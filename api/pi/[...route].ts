import {
  applyPiCors,
  getPiApiKey,
  PI_PLATFORM_API_BASE,
  readJsonBody,
  resolveExpectedCompletionAmount,
  sendJson,
  signUnlockToken,
  validateU2ATestnetPayment,
  type PiPaymentRecord,
  type VercelReq,
  type VercelRes,
} from '../../server/lib/vercelPayments.ts';

const PI_API_BASE = 'https://api.testnet.minepi.com/v2';
const TESTNET_AMOUNT_PI = 0.01;
const TESTNET_WALLET =
  process.env.PI_TESTNET_WALLET?.trim() || 'GDD4KZEBDEJMYJYP6O5SCBHE5GGIF6K3RTHCF4ZGIWWIPGAHLTTXZB2O';

function resolvePiSubroute(req: VercelReq): string {
  const fromQuery = req.query?.route;
  if (Array.isArray(fromQuery) && fromQuery.length > 0) {
    return fromQuery.map((s) => String(s).trim()).filter(Boolean).join('/').toLowerCase();
  }
  if (typeof fromQuery === 'string' && fromQuery.trim()) {
    return fromQuery.trim().replace(/^\/+|\/+$/g, '').toLowerCase();
  }
  const pathOnly = (req.url || '/').split('?')[0];
  return pathOnly.replace(/^\/api\/pi\/?/i, '').replace(/\/+$/, '').toLowerCase();
}

function getStatusPayload() {
  const piKey = getPiApiKey();
  return {
    ok: true,
    success: true,
    app: 'IFIOK-EN',
    appUrl: 'https://ifiok-en.vercel.app',
    environment: 'testnet',
    apiBase: PI_PLATFORM_API_BASE,
    sdkVersion: '2.0',
    direction: 'user_to_app',
    testAmountPi: TESTNET_AMOUNT_PI,
    testnetWallet: TESTNET_WALLET,
    piServerKeyConfigured: piKey.length > 10,
  };
}

async function handleAuth(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { success: false, ok: false, error: 'Method Not Allowed' });
  }

  const body = await readJsonBody(req);
  const accessToken = typeof body.accessToken === 'string' ? body.accessToken.trim() : '';

  if (!accessToken) {
    return sendJson(res, 400, { success: false, ok: false, error: 'Pi accessToken is required.' });
  }

  const piKey = getPiApiKey();
  if (!piKey || piKey.length <= 10) {
    return sendJson(res, 503, {
      success: false,
      ok: false,
      error: 'PI_API_KEY is not configured on the server.',
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const meRes = await fetch(`${PI_API_BASE}/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal: controller.signal,
    });

    if (!meRes.ok) {
      const errBody = await meRes.text().catch(() => '');
      console.error('Pi auth verification failed', { status: meRes.status });
      return sendJson(res, 401, {
        success: false,
        ok: false,
        error: `Pi Network rejected the accessToken (${meRes.status})${errBody ? `: ${errBody.slice(0, 160)}` : '.'}`,
      });
    }

    const meData = (await meRes.json().catch(() => ({}))) as {
      uid?: string;
      username?: string;
    };

    const uid = typeof meData.uid === 'string' ? meData.uid.trim() : '';
    const username = typeof meData.username === 'string' ? meData.username.trim() : '';

    if (!uid || !username) {
      console.error('Pi auth verification failed', { reason: 'Incomplete Pi user identity' });
      return sendJson(res, 401, {
        success: false,
        ok: false,
        error: 'Incomplete Pi user identity returned by Pi Network.',
      });
    }

    return sendJson(res, 200, {
      success: true,
      ok: true,
      username,
      uid,
      piUser: {
        uid,
        username,
      },
    });
  } catch (err) {
    console.error('Pi auth verification error', { error: err instanceof Error ? err.message : String(err) });
    return sendJson(res, 502, {
      success: false,
      ok: false,
      error: `Unable to reach Pi verification service: ${err instanceof Error ? err.message : String(err)}`,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function handleApprove(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, success: false, piStatus: 405, error: 'Method Not Allowed', details: null });
  }

  const body = await readJsonBody(req);
  const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';

  if (!paymentId) {
    return sendJson(res, 400, { ok: false, success: false, piStatus: 400, error: 'paymentId is required.', details: null });
  }

  const piKey = getPiApiKey();
  console.log('APPROVE START', {
    paymentId,
    keyExists: Boolean(piKey && piKey.length > 10),
    origin: typeof req.headers.origin === 'string' ? req.headers.origin : '',
  });
  if (!piKey || piKey.length <= 10) {
    return sendJson(res, 500, {
      ok: false,
      success: false,
      piStatus: 500,
      error: 'PI_API_KEY MISSING IN VERCEL',
      details: null,
    });
  }

  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3900);
  try {
    const approveRes = await fetch(
      `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/approve`,
      {
        method: 'POST',
        headers: { Authorization: `Key ${piKey}` },
        signal: controller.signal,
      }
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
      return sendJson(res, piStatus >= 400 && piStatus < 500 ? piStatus : 502, {
        ok: false,
        success: false,
        piStatus,
        error: `Pi Server Approval failed (${piStatus}).`,
        details: rawText ? rawText.slice(0, 300) : null,
      });
    }

    const catalogCheck = resolveExpectedCompletionAmount(body, approvedJson);
    if (catalogCheck.ok === false) {
      return sendJson(res, catalogCheck.statusCode, {
        ok: false,
        success: false,
        piStatus,
        error: catalogCheck.error,
        details: approvedJson,
      });
    }

    const postCheck = validateU2ATestnetPayment(approvedJson, paymentId, catalogCheck.expectedAmountPi);
    if (postCheck.valid === false) {
      return sendJson(res, postCheck.statusCode, {
        ok: false,
        success: false,
        piStatus,
        error: postCheck.error,
        details: approvedJson,
      });
    }

    return sendJson(res, 200, {
      ok: true,
      success: true,
      approved: true,
      piStatus,
      error: null,
      details: approvedJson,
      paymentId,
      amount: approvedJson.amount ?? catalogCheck.expectedAmountPi ?? TESTNET_AMOUNT_PI,
      status: 'approved',
      environment: 'testnet',
      elapsedMs,
    });
  } catch (err) {
    return sendJson(res, 502, {
      ok: false,
      success: false,
      piStatus: 502,
      error: `Pi approval request error: ${err instanceof Error ? err.message : String(err)}`,
      details: null,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function handleComplete(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, success: false, piStatus: 405, error: 'Method Not Allowed', details: null });
  }

  const body = await readJsonBody(req);
  const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
  const txid = typeof body.txid === 'string' ? body.txid.trim() : '';
  const orderTypeRaw = typeof body.orderType === 'string' ? body.orderType.trim() : '';
  const referenceId = Number(body.referenceId || 0);
  const planSlug = typeof body.planSlug === 'string' ? body.planSlug.trim() : '';

  if (!paymentId || !txid) {
    return sendJson(res, 400, {
      ok: false,
      success: false,
      piStatus: 400,
      error: 'paymentId and txid are required.',
      details: null,
    });
  }

  const piKey = getPiApiKey();
  if (!piKey || piKey.length <= 10) {
    return sendJson(res, 500, {
      ok: false,
      success: false,
      piStatus: 500,
      error: 'PI_API_KEY MISSING IN VERCEL',
      details: null,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9500);
  try {
    const completeRes = await fetch(
      `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/complete`,
      {
        method: 'POST',
        headers: {
          Authorization: `Key ${piKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ txid }),
        signal: controller.signal,
      }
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
      return sendJson(res, piStatus >= 400 && piStatus < 500 ? piStatus : 502, {
        ok: false,
        success: false,
        piStatus,
        error: `Pi Server Completion failed (${piStatus}).`,
        details: rawText ? rawText.slice(0, 300) : null,
      });
    }

    const catalogCheck = resolveExpectedCompletionAmount(body, completedJson);
    if (catalogCheck.ok === false) {
      return sendJson(res, catalogCheck.statusCode, {
        ok: false,
        success: false,
        piStatus,
        error: catalogCheck.error,
        details: completedJson,
      });
    }

    const postCheck = validateU2ATestnetPayment(completedJson, paymentId, catalogCheck.expectedAmountPi);
    if (postCheck.valid === false) {
      return sendJson(res, postCheck.statusCode, {
        ok: false,
        success: false,
        piStatus,
        error: postCheck.error,
        details: completedJson,
      });
    }

    if (completedJson.transaction?.txid && completedJson.transaction.txid !== txid) {
      return sendJson(res, 409, {
        ok: false,
        success: false,
        piStatus,
        error: 'Submitted txid does not match Pi transaction.',
        details: completedJson,
      });
    }

    const verified = Boolean(completedJson.status?.transaction_verified || completedJson.transaction?.verified);
    if (!completedJson.status?.developer_completed || !verified) {
      return sendJson(res, 400, {
        ok: false,
        success: false,
        piStatus,
        error: 'Pi Platform did not verify Testnet completion.',
        details: completedJson,
      });
    }

    const rawType = (orderTypeRaw || completedJson.metadata?.orderType || '') as string;
    const normalizedType = rawType === 'gig' ? 'service' : rawType;
    const resolvedRefId = referenceId || Number(completedJson.metadata?.referenceId || 0);
    const unlockToken =
      normalizedType && ['course', 'product', 'service', 'subscription'].includes(normalizedType)
        ? signUnlockToken({
            itemType: normalizedType as 'course' | 'product' | 'service' | 'subscription',
            itemId: resolvedRefId,
            planSlug:
              planSlug ||
              (typeof completedJson.metadata?.planSlug === 'string' ? completedJson.metadata.planSlug : undefined),
            paymentId,
            txid,
          })
        : null;

    return sendJson(res, 200, {
      ok: true,
      success: true,
      completed: true,
      unlocked: Boolean(unlockToken || true),
      piStatus,
      error: null,
      details: completedJson,
      paymentId,
      txid,
      amount: completedJson.amount ?? catalogCheck.expectedAmountPi ?? TESTNET_AMOUNT_PI,
      unlockToken,
      status: 'completed',
      environment: 'testnet',
    });
  } catch (err) {
    return sendJson(res, 502, {
      ok: false,
      success: false,
      piStatus: 502,
      error: `Pi completion request error: ${err instanceof Error ? err.message : String(err)}`,
      details: null,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function handleCancel(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, success: false, piStatus: 405, error: 'Method Not Allowed', details: null });
  }

  const body = await readJsonBody(req);
  const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
  if (!paymentId) {
    return sendJson(res, 400, { ok: false, success: false, piStatus: 400, error: 'paymentId is required.', details: null });
  }

  const piKey = getPiApiKey();
  if (piKey && piKey.length > 10) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    try {
      await fetch(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Key ${piKey}` },
        signal: controller.signal,
      });
    } catch {
      // Non-fatal cancel notification
    } finally {
      clearTimeout(timer);
    }
  }

  return sendJson(res, 200, { success: true, ok: true, cancelled: true, paymentId, environment: 'testnet' });
}

async function handleAdminPayments(req: VercelReq, res: VercelRes) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { success: false, ok: false, error: 'Method Not Allowed' });
  }

  const headerToken =
    typeof req.headers['x-pi-access-token'] === 'string' ? req.headers['x-pi-access-token'].trim() : '';
  if (!headerToken) {
    return sendJson(res, 403, { success: false, ok: false, error: 'Access Denied - Admin Only' });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const meRes = await fetch(`${PI_API_BASE}/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${headerToken}`,
      },
      signal: controller.signal,
    });
    if (!meRes.ok) {
      return sendJson(res, 403, { success: false, ok: false, error: 'Access Denied - Admin Only' });
    }
    const data = (await meRes.json().catch(() => ({}))) as {
      username?: string;
    };
    const username = typeof data?.username === 'string' ? data.username.trim() : '';
    if (username.replace(/^@/, '').toLowerCase() !== 'ifiok1967') {
      return sendJson(res, 403, { success: false, ok: false, error: 'Access Denied - Admin Only' });
    }

    return sendJson(res, 200, { success: true, ok: true, payments: [] });
  } catch {
    return sendJson(res, 502, { success: false, ok: false, error: 'Unable to verify Admin identity.' });
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: VercelReq, res: VercelRes) {
  applyPiCors(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end();
    return;
  }

  const subroute = resolvePiSubroute(req);

  if (subroute === 'status' || subroute === 'config' || subroute === '') {
    return sendJson(res, 200, getStatusPayload());
  }
  if (subroute === 'auth') {
    return handleAuth(req, res);
  }
  if (subroute === 'approve') {
    return handleApprove(req, res);
  }
  if (subroute === 'complete') {
    return handleComplete(req, res);
  }
  if (subroute === 'cancel') {
    return handleCancel(req, res);
  }
  if (subroute === 'payments') {
    return handleAdminPayments(req, res);
  }

  return sendJson(res, 404, { ok: false, success: false, error: `Unknown Pi route: /api/pi/${subroute}` });
}
