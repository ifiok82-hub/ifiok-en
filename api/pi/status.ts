import {
  applyPiCors,
  getPiApiKey,
  PI_TESTNET_API_BASE,
  sendJson,
  type VercelReq,
  type VercelRes,
} from '../../server/lib/vercelPayments.ts';

export default function handler(req: VercelReq, res: VercelRes) {
  applyPiCors(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const piKey = getPiApiKey();
  return sendJson(res, 200, {
    success: true,
    ok: true,
    app: 'IFIOK-EN',
    appUrl: 'https://ifiok-en.vercel.app',
    environment: 'testnet',
    apiBase: PI_TESTNET_API_BASE,
    sdkVersion: '2.0',
    direction: 'user_to_app',
    testAmountPi: 0.01,
    testnetWallet: process.env.PI_TESTNET_WALLET?.trim() || 'GDD4KZEBDEJMYJYP6O5SCBHE5GGIF6K3RTHCF4ZGIWWIPGAHLTTXZB2O',
    piServerKeyConfigured: piKey.length > 10,
  });
}
