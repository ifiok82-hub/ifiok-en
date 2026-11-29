import {
  applyPiCors,
  getPiApiKey,
  readJsonBody,
  sendJson,
  type VercelReq,
  type VercelRes,
} from '../../server/lib/vercelPayments.ts';

const PI_PLATFORM_ME_URL = 'https://api.minepi.com/v2/me';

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
    // Verify the Pioneer's accessToken directly with Pi Platform API; never trust frontend username/uid.
    const meRes = await fetch(PI_PLATFORM_ME_URL, {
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
