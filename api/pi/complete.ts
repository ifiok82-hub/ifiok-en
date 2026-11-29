import {
  applyPiCors,
  getPiApiKey,
  PI_TESTNET_API_BASE,
  readJsonBody,
  sendJson,
  validateU2ATestnetPayment,
  type PiPaymentRecord,
  type VercelReq,
  type VercelRes,
} from '../../server/lib/vercelPayments.ts';

export default async function handler(req: VercelReq, res: VercelRes) {
  applyPiCors(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { success: false, ok: false, error: 'Method Not Allowed' });
  }

  const body = await readJsonBody(req);
  const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
  const txid = typeof body.txid === 'string' ? body.txid.trim() : '';

  if (!paymentId || !txid) {
    return sendJson(res, 400, { success: false, ok: false, error: 'paymentId and txid are required.' });
  }

  console.log('Complete called', { paymentId, txid });

  const piKey = getPiApiKey();
  if (!piKey || piKey.length <= 10) {
    console.error('Complete failed', { paymentId, error: 'PI_API_KEY missing' });
    return sendJson(res, 503, {
      success: false,
      ok: false,
      error: 'PI_API_KEY is not configured on the server.',
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9500);
  try {
    // Call Pi Testnet API /complete directly with txid
    const completeRes = await fetch(
      `${PI_TESTNET_API_BASE}/payments/${encodeURIComponent(paymentId)}/complete`,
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

    const rawText = await completeRes.text();
    let completedJson: PiPaymentRecord = {};
    try {
      completedJson = rawText ? (JSON.parse(rawText) as PiPaymentRecord) : {};
    } catch {
      completedJson = {};
    }

    if (!completeRes.ok) {
      // Check if payment was already completed idempotently
      const inspectRes = await fetch(
        `${PI_TESTNET_API_BASE}/payments/${encodeURIComponent(paymentId)}`,
        {
          headers: { Authorization: `Key ${piKey}` },
          signal: controller.signal,
        }
      ).catch(() => null);
      if (inspectRes && inspectRes.ok) {
        const inspected = (await inspectRes.json().catch(() => ({}))) as PiPaymentRecord;
        const alreadyVerified = Boolean(
          inspected.status?.developer_completed &&
            (inspected.status?.transaction_verified || inspected.transaction?.verified)
        );
        if (alreadyVerified && (!inspected.transaction?.txid || inspected.transaction.txid === txid)) {
          const check = validateU2ATestnetPayment(inspected, paymentId);
          if (check.valid === false) {
            return sendJson(res, check.statusCode, { success: false, ok: false, error: check.error });
          }
          console.log('Complete success (idempotent)', { paymentId, txid, amount: inspected.amount });
          return sendJson(res, 200, {
            success: true,
            ok: true,
            completed: true,
            alreadyCompleted: true,
            paymentId,
            txid,
            amount: inspected.amount ?? 0.01,
            status: 'completed',
            environment: 'testnet',
          });
        }
      }

      console.error('Complete failed', { paymentId, status: completeRes.status, body: rawText.slice(0, 300) });
      return sendJson(res, 502, {
        success: false,
        ok: false,
        error: `Pi Testnet Server Completion failed (${completeRes.status}): ${rawText}`,
      });
    }

    const postCheck = validateU2ATestnetPayment(completedJson, paymentId);
    if (postCheck.valid === false) {
      console.error('Complete failed', { paymentId, error: postCheck.error });
      return sendJson(res, postCheck.statusCode, { success: false, ok: false, error: postCheck.error });
    }

    if (completedJson.transaction?.txid && completedJson.transaction.txid !== txid) {
      return sendJson(res, 409, {
        success: false,
        ok: false,
        error: 'Submitted txid does not match Pi Testnet transaction.',
      });
    }

    const verified = Boolean(completedJson.status?.transaction_verified || completedJson.transaction?.verified);
    if (!completedJson.status?.developer_completed || !verified) {
      console.error('Complete failed', { paymentId, error: 'Transaction not verified on Testnet' });
      return sendJson(res, 400, {
        success: false,
        ok: false,
        error: 'Pi Platform did not verify Testnet completion.',
      });
    }

    console.log('Complete success', { paymentId, txid, amount: completedJson.amount ?? 0.01 });
    return sendJson(res, 200, {
      success: true,
      ok: true,
      completed: true,
      paymentId,
      txid,
      amount: completedJson.amount ?? 0.01,
      status: 'completed',
      environment: 'testnet',
    });
  } catch (err) {
    console.error('Complete failed', { paymentId, error: err instanceof Error ? err.message : String(err) });
    return sendJson(res, 502, {
      success: false,
      ok: false,
      error: `Pi Testnet completion request error: ${err instanceof Error ? err.message : String(err)}`,
    });
  } finally {
    clearTimeout(timer);
  }
}
