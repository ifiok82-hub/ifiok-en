import { Router } from 'express';
import { db, getSettingsMap } from '../db.ts';
import { AppStudioAuthError, exchangePiTokenWithAppStudio } from '../lib/piAppStudioAuth.ts';
import {
  getPiApiKey as getSharedPiApiKey,
  PI_PLATFORM_API_BASE,
  resolveExpectedCompletionAmount,
  signUnlockToken,
  validateU2ATestnetPayment,
  type CustomCatalogPriceLookup,
  type PiPaymentRecord,
} from '../lib/vercelPayments.ts';
import {
  assignRole,
  createNotification,
  loadUserWithRoles,
  optionalAuth,
  recordAudit,
  recordSecurityEvent,
  setSessionCookie,
  signSessionToken,
} from '../middleware/auth.ts';

const router = Router();

const PI_API_BASE = PI_PLATFORM_API_BASE;
const TESTNET_AMOUNT_PI = 0.01;
const TESTNET_APP_WALLET =
  process.env.PI_TESTNET_WALLET?.trim() || 'GDD4KZEBDEJMYJYP6O5SCBHE5GGIF6K3RTHCF4ZGIWWIPGAHLTTXZB2O';
const TESTNET_APP_URL = 'https://ifiok-en.vercel.app';

function getPiApiKey(): string | null {
  const key = getSharedPiApiKey();
  return key && key.length > 10 ? key : null;
}

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

const expressCatalogLookup: CustomCatalogPriceLookup = ({ orderType, referenceId, quantity, planSlug }) => {
  const settings = getSettingsMap();
  if (orderType === 'course') {
    const row = db
      .prepare(`SELECT price_pi FROM courses WHERE id = ? AND approval_status = 'approved'`)
      .get(referenceId) as { price_pi: number } | undefined;
    return row ? Number(row.price_pi) : null;
  }
  if (orderType === 'product') {
    const row = db
      .prepare(`SELECT price_pi FROM products WHERE id = ? AND approval_status = 'approved'`)
      .get(referenceId) as { price_pi: number } | undefined;
    if (!row) return null;
    const subtotal = Number(row.price_pi) * quantity;
    const commPct = Number(settings.marketplace_commission_pct || 5);
    return Number((subtotal + (subtotal * commPct) / 100).toFixed(4));
  }
  if (orderType === 'service') {
    const row = db
      .prepare(`SELECT price_pi FROM freelance_services WHERE id = ? AND approval_status = 'approved'`)
      .get(referenceId) as { price_pi: number } | undefined;
    if (!row) return null;
    const commPct = Number(settings.freelance_commission_pct || 8);
    return Number((Number(row.price_pi) + (Number(row.price_pi) * commPct) / 100).toFixed(4));
  }
  if (orderType === 'subscription') {
    const prices: Record<string, number> = {
      pro_creator: Number(settings.subscription_pro_pi || 12),
      verified_business: Number(settings.subscription_business_pi || 35),
      enterprise: Number(settings.subscription_enterprise_pi || 90),
    };
    return prices[planSlug] ?? null;
  }
  return null;
};

router.get('/status', (_req, res) => {
  res.json({
    success: true,
    ok: true,
    app: 'IFIOK-EN',
    appUrl: TESTNET_APP_URL,
    environment: 'testnet',
    apiBase: PI_API_BASE,
    sdkVersion: '2.0',
    direction: 'user_to_app',
    testAmountPi: TESTNET_AMOUNT_PI,
    testnetWallet: TESTNET_APP_WALLET,
    piServerKeyConfigured: Boolean(getPiApiKey()),
  });
});

// Optional badge / profile enrichment endpoint; decoupled so payment flows never depend on it.
router.post('/auth', async (req, res) => {
  const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
  const appStudioSession =
    typeof req.body?.appStudioSession === 'string' && req.body.appStudioSession.trim()
      ? req.body.appStudioSession.trim()
      : 'piappstudio-RsKPKVTM5NR6Lji7gF8t3PUN29yGIUqI';

  if (!accessToken) {
    return res.status(400).json({ success: false, ok: false, error: 'Pi accessToken is required.' });
  }

  try {
    const appStudio = await exchangePiTokenWithAppStudio(accessToken);
    const piUser = appStudio.user;

    const existing = db.prepare(`SELECT id, status FROM users WHERE pi_uid = ?`).get(piUser.uid) as
      | { id: number; status: string }
      | undefined;

    if (existing && existing.status === 'suspended') {
      return res.status(403).json({
        success: false,
        ok: false,
        error: 'Your account is currently suspended.',
      });
    }

    let userId: number;
    if (!existing) {
      userId = db.transaction(() => {
        const ins = db.prepare(`
          INSERT INTO users (pi_uid, pi_username, full_name, account_type)
          VALUES (?, ?, ?, 'member')
        `).run(piUser.uid, piUser.username, piUser.username);
        const id = Number(ins.lastInsertRowid);
        assignRole(id, 'member', id);
        createNotification(
          id,
          'welcome',
          'Pi Account Connected',
          `Verified Pi Network username @${piUser.username} connected.`,
          'profile'
        );
        recordAudit(id, 'pi_appstudio_auth_registered', 'user', id, req.ip || '', {
          pi_username: piUser.username,
          appStudioSession,
        });
        return id;
      })();
    } else {
      userId = existing.id;
      db.prepare(`UPDATE users SET pi_username = ?, updated_at = datetime('now') WHERE id = ?`).run(
        piUser.username,
        userId
      );
      recordAudit(userId, 'pi_appstudio_auth_login', 'user', userId, req.ip || '', {
        pi_username: piUser.username,
        appStudioSession,
      });
    }

    const memberUser = loadUserWithRoles(userId);
    const sessionToken = signSessionToken(userId);
    setSessionCookie(res, sessionToken, req);

    return res.json({
      success: true,
      ok: true,
      username: piUser.username,
      uid: piUser.uid,
      appStudioSession,
      sessionToken,
      piUser: {
        uid: piUser.uid,
        username: piUser.username,
      },
      user: memberUser,
    });
  } catch (err) {
    if (err instanceof AppStudioAuthError) {
      recordSecurityEvent(
        'pi_auth_rejected',
        'warning',
        null,
        req.ip || '',
        err.message.slice(0, 180)
      );
      return res.status(err.statusCode).json({
        success: false,
        ok: false,
        error: err.message,
      });
    }
    return res.status(502).json({
      success: false,
      ok: false,
      error: `Unable to reach Pi authentication verification: ${err instanceof Error ? err.message : String(err)}`,
    });
  }
});

// Direct fast Server Approval (< 4s) to api.testnet.minepi.com: zero pre-GET, zero order lookup, zero DB delay before fetch.
router.post('/approve', optionalAuth, async (req, res) => {
  const paymentId = typeof req.body?.paymentId === 'string' ? req.body.paymentId.trim() : '';
  const verifiedUsername = req.authUser?.pi_username || '';
  const verifiedPiUid = req.authUser?.pi_uid || '';

  if (!paymentId) {
    return res.status(400).json({
      ok: false,
      success: false,
      piStatus: 400,
      error: 'paymentId is required for server approval.',
      details: null,
    });
  }

  const piKey = getPiApiKey();
  if (!piKey) {
    recordSecurityEvent(
      'pi_testnet_missing_api_key',
      'warning',
      req.authUser?.id ?? null,
      req.ip || '',
      `Approval attempted for ${paymentId} without PI_NETWORK_API_KEY/PI_API_KEY configured`
    );
    return res.status(503).json({
      ok: false,
      success: false,
      piStatus: 503,
      error: 'PI_NETWORK_API_KEY / PI_API_KEY is not configured on the server.',
      details: null,
    });
  }

  const startedAt = Date.now();
  try {
    const approveRes = await fetchWithTimeout(
      `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/approve`,
      {
        method: 'POST',
        headers: { Authorization: `Key ${piKey}` },
      },
      3900
    );

    const piStatus = approveRes.status;
    const rawText = await approveRes.text();
    let approvedJson: PiPaymentRecord = {};
    try {
      approvedJson = rawText ? (JSON.parse(rawText) as PiPaymentRecord) : {};
    } catch {
      approvedJson = {};
    }

    const elapsedMs = Date.now() - startedAt;

    if (!approveRes.ok) {
      db.prepare(`
        INSERT INTO pi_testnet_payments (payment_id, username, pi_uid, user_id, amount_pi, memo, metadata_json, status, error_message)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'failed', ?)
        ON CONFLICT(payment_id) DO UPDATE SET
          status = 'failed',
          error_message = excluded.error_message,
          updated_at = datetime('now')
      `).run(
        paymentId,
        verifiedUsername,
        verifiedPiUid,
        req.authUser?.id ?? null,
        TESTNET_AMOUNT_PI,
        'IFIOK-EN Testnet Payment',
        '{}',
        rawText.slice(0, 400)
      );
      return res.status(piStatus >= 400 && piStatus < 500 ? piStatus : 502).json({
        ok: false,
        success: false,
        piStatus,
        error: `Pi Server Approval failed (${piStatus}).`,
        details: rawText ? rawText.slice(0, 300) : null,
      });
    }

    const bodyRecord = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const catalogCheck = resolveExpectedCompletionAmount(bodyRecord, approvedJson, expressCatalogLookup);
    if (catalogCheck.ok === false) {
      return res.status(catalogCheck.statusCode).json({
        ok: false,
        success: false,
        piStatus,
        error: catalogCheck.error,
        details: approvedJson,
      });
    }

    const validation = validateU2ATestnetPayment(approvedJson, paymentId, catalogCheck.expectedAmountPi);
    if (validation.valid === false) {
      recordSecurityEvent(
        'pi_testnet_approval_validation_failed',
        'warning',
        req.authUser?.id ?? null,
        req.ip || '',
        `${paymentId}: ${validation.error}`
      );
      return res.status(validation.statusCode).json({
        ok: false,
        success: false,
        piStatus,
        error: validation.error,
        details: approvedJson,
      });
    }

    const resolvedAmount =
      typeof approvedJson.amount === 'number' ? approvedJson.amount : (catalogCheck.expectedAmountPi ?? TESTNET_AMOUNT_PI);
    const resolvedUid = verifiedPiUid || approvedJson.user_uid || '';

    db.prepare(`
      INSERT INTO pi_testnet_payments (
        payment_id, username, pi_uid, user_id, amount_pi, memo, metadata_json, environment, status, verification_payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'testnet', 'approved', ?)
      ON CONFLICT(payment_id) DO UPDATE SET
        username = CASE WHEN excluded.username != '' THEN excluded.username ELSE pi_testnet_payments.username END,
        pi_uid = CASE WHEN excluded.pi_uid != '' THEN excluded.pi_uid ELSE pi_testnet_payments.pi_uid END,
        status = CASE WHEN pi_testnet_payments.status = 'completed' THEN 'completed' ELSE 'approved' END,
        verification_payload_json = excluded.verification_payload_json,
        error_message = '',
        updated_at = datetime('now')
    `).run(
      paymentId,
      verifiedUsername,
      resolvedUid,
      req.authUser?.id ?? null,
      resolvedAmount,
      approvedJson.memo || 'IFIOK-EN Testnet Payment',
      JSON.stringify(approvedJson.metadata || {}),
      JSON.stringify(approvedJson)
    );

    recordAudit(req.authUser?.id ?? null, 'pi_testnet_approved', 'pi_testnet_payment', paymentId, req.ip || '', {
      paymentId,
      username: verifiedUsername,
      amount: resolvedAmount,
      elapsedMs,
      environment: 'testnet',
    });

    return res.json({
      ok: true,
      success: true,
      approved: true,
      piStatus,
      error: null,
      details: approvedJson,
      paymentId,
      amount: resolvedAmount,
      username: verifiedUsername,
      status: 'approved',
      environment: 'testnet',
      elapsedMs,
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      success: false,
      piStatus: 502,
      error: `Pi Server Approval communication error: ${err instanceof Error ? err.message : String(err)}`,
      details: null,
    });
  }
});

// Direct completion to api.testnet.minepi.com: zero pre-GET / order lookup, strict server catalog amount verification.
router.post('/complete', optionalAuth, async (req, res) => {
  const bodyRecord = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const paymentId = typeof bodyRecord.paymentId === 'string' ? bodyRecord.paymentId.trim() : '';
  const txid = typeof bodyRecord.txid === 'string' ? bodyRecord.txid.trim() : '';
  const orderTypeRaw = typeof bodyRecord.orderType === 'string' ? bodyRecord.orderType.trim() : '';
  const referenceId = Number(bodyRecord.referenceId || 0);
  const planSlug = typeof bodyRecord.planSlug === 'string' ? bodyRecord.planSlug.trim() : '';
  const verifiedUsername = req.authUser?.pi_username || '';
  const verifiedPiUid = req.authUser?.pi_uid || '';

  if (!paymentId || !txid) {
    return res.status(400).json({
      ok: false,
      success: false,
      piStatus: 400,
      error: 'paymentId and txid are required for server completion.',
      details: null,
    });
  }

  // Block replay of a txid already used by another paymentId
  const duplicateTx = db.prepare(`
    SELECT payment_id FROM pi_testnet_payments WHERE txid = ? AND payment_id != ? AND status = 'completed'
  `).get(txid, paymentId) as { payment_id: string } | undefined;
  if (duplicateTx) {
    recordSecurityEvent(
      'pi_testnet_duplicate_txid',
      'critical',
      req.authUser?.id ?? null,
      req.ip || '',
      `Blocked duplicate txid ${txid} for ${paymentId} (already bound to ${duplicateTx.payment_id})`
    );
    return res.status(409).json({
      ok: false,
      success: false,
      piStatus: 409,
      error: 'Duplicate blockchain transaction ID (txid) rejected.',
      details: null,
    });
  }

  const piKey = getPiApiKey();
  if (!piKey) {
    return res.status(503).json({
      ok: false,
      success: false,
      piStatus: 503,
      error: 'PI_NETWORK_API_KEY / PI_API_KEY is not configured on the server.',
      details: null,
    });
  }

  const startedAt = Date.now();
  try {
    const completeRes = await fetchWithTimeout(
      `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/complete`,
      {
        method: 'POST',
        headers: {
          Authorization: `Key ${piKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ txid }),
      },
      9500
    );

    const piStatus = completeRes.status;
    const rawText = await completeRes.text();
    let completedJson: PiPaymentRecord = {};
    try {
      completedJson = rawText ? (JSON.parse(rawText) as PiPaymentRecord) : {};
    } catch {
      completedJson = {};
    }

    if (!completeRes.ok) {
      db.prepare(`
        INSERT INTO pi_testnet_payments (payment_id, txid, username, pi_uid, user_id, amount_pi, status, error_message)
        VALUES (?, ?, ?, ?, ?, ?, 'failed', ?)
        ON CONFLICT(payment_id) DO UPDATE SET
          txid = excluded.txid,
          status = 'failed',
          error_message = excluded.error_message,
          updated_at = datetime('now')
      `).run(
        paymentId,
        txid,
        verifiedUsername,
        verifiedPiUid,
        req.authUser?.id ?? null,
        TESTNET_AMOUNT_PI,
        rawText.slice(0, 400)
      );

      return res.status(piStatus >= 400 && piStatus < 500 ? piStatus : 502).json({
        ok: false,
        success: false,
        piStatus,
        error: `Pi Server Completion failed (${piStatus}).`,
        details: rawText ? rawText.slice(0, 300) : null,
      });
    }

    const catalogCheck = resolveExpectedCompletionAmount(bodyRecord, completedJson, expressCatalogLookup);
    if (catalogCheck.ok === false) {
      return res.status(catalogCheck.statusCode).json({
        ok: false,
        success: false,
        piStatus,
        error: catalogCheck.error,
        details: completedJson,
      });
    }

    const validation = validateU2ATestnetPayment(completedJson, paymentId, catalogCheck.expectedAmountPi);
    if (validation.valid === false) {
      return res.status(validation.statusCode).json({
        ok: false,
        success: false,
        piStatus,
        error: validation.error,
        details: completedJson,
      });
    }

    if (completedJson.transaction?.txid && completedJson.transaction.txid !== txid) {
      return res.status(409).json({
        ok: false,
        success: false,
        piStatus,
        error: 'Submitted txid does not match Pi Platform record.',
        details: completedJson,
      });
    }

    const txVerified = Boolean(completedJson?.status?.transaction_verified || completedJson?.transaction?.verified);
    const devCompleted = Boolean(completedJson?.status?.developer_completed);

    if (!devCompleted || !txVerified) {
      return res.status(400).json({
        ok: false,
        success: false,
        piStatus,
        error: 'Pi Platform did not confirm both developer_completed and transaction_verified on Testnet.',
        details: completedJson,
      });
    }

    const resolvedAmount =
      typeof completedJson.amount === 'number' ? completedJson.amount : (catalogCheck.expectedAmountPi ?? TESTNET_AMOUNT_PI);
    const resolvedUid = verifiedPiUid || completedJson.user_uid || '';
    const existingRow = db.prepare(`SELECT username FROM pi_testnet_payments WHERE payment_id = ?`).get(paymentId) as
      | { username: string }
      | undefined;
    const dbUserByUid = resolvedUid
      ? (db.prepare(`SELECT pi_username FROM users WHERE pi_uid = ?`).get(resolvedUid) as { pi_username: string } | undefined)
      : undefined;
    const finalUsername = verifiedUsername || existingRow?.username || dbUserByUid?.pi_username || '';
    const elapsedMs = Date.now() - startedAt;

    db.prepare(`
      INSERT INTO pi_testnet_payments (
        payment_id, txid, username, pi_uid, user_id, amount_pi, memo, metadata_json, environment, status, verification_payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'testnet', 'completed', ?)
      ON CONFLICT(payment_id) DO UPDATE SET
        txid = excluded.txid,
        username = CASE WHEN excluded.username != '' THEN excluded.username ELSE pi_testnet_payments.username END,
        pi_uid = CASE WHEN excluded.pi_uid != '' THEN excluded.pi_uid ELSE pi_testnet_payments.pi_uid END,
        status = 'completed',
        verification_payload_json = excluded.verification_payload_json,
        error_message = '',
        updated_at = datetime('now')
    `).run(
      paymentId,
      txid,
      finalUsername,
      resolvedUid,
      req.authUser?.id ?? null,
      resolvedAmount,
      completedJson.memo || 'IFIOK-EN Testnet Payment',
      JSON.stringify(completedJson.metadata || {}),
      JSON.stringify(completedJson)
    );

    const rawType = (orderTypeRaw || completedJson.metadata?.orderType || '') as string;
    const normalizedType = rawType === 'gig' ? 'service' : rawType;
    const resolvedRefId = referenceId || Number(completedJson.metadata?.referenceId || 0);
    const unlockToken =
      normalizedType && ['course', 'product', 'service', 'subscription'].includes(normalizedType)
        ? signUnlockToken({
            itemType: normalizedType as 'course' | 'product' | 'service' | 'subscription',
            itemId: resolvedRefId,
            planSlug: planSlug || (typeof completedJson.metadata?.planSlug === 'string' ? completedJson.metadata.planSlug : undefined),
            paymentId,
            txid,
          })
        : null;

    // Post-settlement local SQLite unlock when user is signed in (never blocks Pi settlement)
    const userId = req.authUser?.id;
    if (userId && normalizedType && resolvedRefId > 0 && ['course', 'product'].includes(normalizedType)) {
      try {
        db.transaction(() => {
          const orderRes = db.prepare(`
            INSERT INTO orders (buyer_user_id, order_type, reference_id, item_title, subtotal_pi, platform_fee_pi, total_pi, status, fulfillment_status)
            VALUES (?, ?, ?, ?, ?, 0, ?, 'paid', 'unlocked_digital')
          `).run(
            userId,
            normalizedType,
            resolvedRefId,
            completedJson.memo || `${normalizedType} #${resolvedRefId}`,
            resolvedAmount,
            resolvedAmount
          );
          const orderId = Number(orderRes.lastInsertRowid);
          db.prepare(`
            INSERT OR REPLACE INTO entitlements (user_id, order_id, item_type, item_id, is_unlocked, unlocked_at)
            VALUES (?, ?, ?, ?, 1, datetime('now'))
          `).run(userId, orderId, normalizedType, resolvedRefId);
          if (normalizedType === 'course') {
            db.prepare(`
              INSERT OR REPLACE INTO enrolments (user_id, course_id, progress_percent, status)
              VALUES (?, ?, 0, 'active')
            `).run(userId, resolvedRefId);
          }
        })();
      } catch {
        // Non-fatal SQLite mirror update
      }
    }

    recordAudit(req.authUser?.id ?? null, 'pi_testnet_completed', 'pi_testnet_payment', paymentId, req.ip || '', {
      paymentId,
      txid,
      username: finalUsername,
      amount: resolvedAmount,
      elapsedMs,
      environment: 'testnet',
    });

    return res.json({
      ok: true,
      success: true,
      completed: true,
      unlocked: true,
      piStatus,
      error: null,
      details: completedJson,
      paymentId,
      txid,
      amount: resolvedAmount,
      username: finalUsername,
      unlockToken,
      status: 'completed',
      environment: 'testnet',
      elapsedMs,
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      success: false,
      piStatus: 502,
      error: `Pi Server Completion error: ${err instanceof Error ? err.message : String(err)}`,
      details: null,
    });
  }
});

router.post('/cancel', optionalAuth, async (req, res) => {
  const paymentId = typeof req.body?.paymentId === 'string' ? req.body.paymentId.trim() : '';
  const verifiedUsername = req.authUser?.pi_username || '';

  if (!paymentId) {
    return res.status(400).json({ ok: false, success: false, piStatus: 400, error: 'paymentId is required.', details: null });
  }

  const piKey = getPiApiKey();
  if (piKey) {
    await fetchWithTimeout(
      `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/cancel`,
      {
        method: 'POST',
        headers: { Authorization: `Key ${piKey}` },
      },
      4000
    ).catch(() => undefined);
  }

  db.prepare(`
    INSERT INTO pi_testnet_payments (payment_id, username, user_id, amount_pi, status)
    VALUES (?, ?, ?, ?, 'cancelled')
    ON CONFLICT(payment_id) DO UPDATE SET
      status = CASE WHEN pi_testnet_payments.status = 'completed' THEN 'completed' ELSE 'cancelled' END,
      updated_at = datetime('now')
  `).run(paymentId, verifiedUsername, req.authUser?.id ?? null, TESTNET_AMOUNT_PI);

  return res.json({ ok: true, success: true, cancelled: true, paymentId, environment: 'testnet' });
});

router.get('/payments', optionalAuth, async (req, res) => {
  const sessionUsername = (req.authUser?.pi_username || '').replace(/^@/, '').toLowerCase();
  const isRoleAdmin = Boolean(req.authUser?.roles.some((r) => ['super_admin', 'finance_admin'].includes(r)));
  let authorized = sessionUsername === 'ifiok1967' || isRoleAdmin;

  if (!authorized) {
    const headerToken =
      typeof req.headers['x-pi-access-token'] === 'string' ? req.headers['x-pi-access-token'].trim() : '';
    if (headerToken) {
      try {
        const appStudio = await exchangePiTokenWithAppStudio(headerToken, 4000);
        if ((appStudio.user.username || '').replace(/^@/, '').toLowerCase() === 'ifiok1967') {
          authorized = true;
        }
      } catch {
        // Ignore network/token failure and keep unauthorized
      }
    }
  }

  if (!authorized) {
    return res.status(403).json({
      ok: false,
      success: false,
      error: 'Access Denied - Admin Only (@Ifiok1967)',
    });
  }

  const rows = db.prepare(`
    SELECT id, payment_id, txid, username, pi_uid, amount_pi, memo, environment, status, error_message, created_at, updated_at
    FROM pi_testnet_payments
    ORDER BY id DESC
    LIMIT 30
  `).all();

  return res.json({ ok: true, success: true, payments: rows });
});

export default router;
