import { API_BASE, apiRequest, resolveApiUrl } from './api.ts';
export { API_BASE, resolveApiUrl };
import {
  broadcastTokenToAppStudio,
  clearCachedPiStorage,
  isAppStudioEnvironment,
  sendTokenToAppStudio,
  sendTokenToAppStudioNow,
  startAppStudioHeartbeat,
} from './appStudio.ts';
import {
  DEFAULT_PLATFORM_SETTINGS,
  SEED_COURSES,
  SEED_FREELANCE_SERVICES,
  SEED_MARKET_LISTINGS,
} from './seed.ts';

export interface PiIncompletePayment {
  identifier?: string;
  user_uid?: string;
  amount?: number;
  metadata?: {
    orderId?: number | string;
    orderType?: string;
    referenceId?: number | string;
    quantity?: number | string;
    planSlug?: string;
    productKey?: string;
    type?: string;
    app?: string;
    [key: string]: unknown;
  } | null;
  status?: {
    developer_approved?: boolean;
    transaction_verified?: boolean;
    developer_completed?: boolean;
    cancelled?: boolean;
    user_cancelled?: boolean;
  };
  transaction?: {
    txid?: string;
    verified?: boolean;
  } | null;
}

export interface PiAuthSession {
  username: string;
  uid: string;
  accessToken: string;
  sessionToken?: string;
  connectedAt: string;
}

interface PiSDK {
  init: (config: { version: string; sandbox?: boolean }) => void | Promise<void>;
  authenticate: (
    scopes: string[],
    onIncompletePaymentFound: (payment: PiIncompletePayment) => void
  ) => Promise<{
    accessToken: string;
    user?: { uid?: string; username?: string };
  }>;
  logout?: () => void | Promise<void>;
  createPayment: (
    paymentData: { amount: number; memo: string; metadata: Record<string, unknown> },
    callbacks: {
      onReadyForServerApproval: (paymentId: string) => void | Promise<void>;
      onReadyForServerCompletion: (paymentId: string, txid: string) => void | Promise<void>;
      onCancel: (paymentId: string) => void;
      onError: (error: Error, payment?: unknown) => void;
    }
  ) => void;
}

declare global {
  interface Window {
    Pi?: PiSDK;
  }
}

const PI_AUTH_STORAGE_KEY = 'pi_auth';
const LEGACY_PI_AUTH_STORAGE_KEY = 'ifiok_pi_auth';
const UNLOCK_TOKENS_STORAGE_KEY = 'ifiok_unlock_tokens';
const PAYMENT_RECEIPTS_STORAGE_KEY = 'ifiok_pi_receipts';
export const PI_AUTH_EVENT = 'ifiok-pi-auth-changed';

let initialized = false;
let initPromise: Promise<boolean> | null = null;
let runtimePiAuth: PiAuthSession | null = null;
let paymentScopeAuthorized = false;

// Payment lifecycle tracking & approval deduplication per paymentId
let activePaymentId: string | null = null;
const approvedPaymentIds = new Set<string>();
const inFlightApprovals = new Map<string, Promise<void>>();

function notifyPiAuthChanged(session: PiAuthSession | null) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PI_AUTH_EVENT, { detail: session }));
  }
}

let appStudioCacheClearedOnce = false;
const PI_LOGGED_OUT_FLAG = 'ifiok_pi_logged_out';

export function getStoredPiAuth(): PiAuthSession | null {
  if (typeof window === 'undefined') return null;
  if (runtimePiAuth) return runtimePiAuth;
  if (window.__IFIOK_RUNTIME_PI_AUTH) {
    runtimePiAuth = window.__IFIOK_RUNTIME_PI_AUTH;
    return runtimePiAuth;
  }
  if (isAppStudioEnvironment() && !appStudioCacheClearedOnce) {
    appStudioCacheClearedOnce = true;
    clearCachedPiStorage();
    return null;
  }
  try {
    const raw =
      window.localStorage.getItem(PI_AUTH_STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_PI_AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PiAuthSession>;
    if (!parsed.username || !parsed.uid || !parsed.accessToken) return null;
    return {
      username: parsed.username,
      uid: parsed.uid,
      accessToken: parsed.accessToken,
      sessionToken: parsed.sessionToken,
      connectedAt: parsed.connectedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function safeSetLocalStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage restrictions in embedded WebViews
  }
}

function safeRemoveLocalStorage(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage restrictions in embedded WebViews
  }
}

export function saveStoredPiAuth(session: PiAuthSession | null) {
  if (typeof window === 'undefined') return;
  runtimePiAuth = session;
  window.__IFIOK_RUNTIME_PI_AUTH = session;
  if (!session) {
    paymentScopeAuthorized = false;
  } else {
    appStudioCacheClearedOnce = true;
  }
  if (session) {
    const serialized = JSON.stringify(session);
    safeSetLocalStorage(PI_AUTH_STORAGE_KEY, serialized);
    safeSetLocalStorage(LEGACY_PI_AUTH_STORAGE_KEY, serialized);
    safeSetLocalStorage('pi_access_token', session.accessToken);
    safeSetLocalStorage('pi_user', JSON.stringify({ uid: session.uid, username: session.username }));
    window.__PI_ACCESS_TOKEN = session.accessToken;
    window.__PI_USER = { uid: session.uid, username: session.username };
    window.piAccessToken = session.accessToken;
  } else {
    safeRemoveLocalStorage(PI_AUTH_STORAGE_KEY);
    safeRemoveLocalStorage(LEGACY_PI_AUTH_STORAGE_KEY);
    safeRemoveLocalStorage('pi_access_token');
    safeRemoveLocalStorage('pi_user');
  }
  notifyPiAuthChanged(session);
}

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    );
  });
}

function getPiApiUrl(endpoint: 'auth' | 'approve' | 'complete' | 'cancel'): string {
  return `${API_BASE}/pi/${endpoint}`;
}

function getPiAuthEndpoint(): string {
  return getPiApiUrl('auth');
}

export function isPiSdkAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.Pi);
}

// Call Pi.init({ version: '2.0', sandbox: true }) strictly once per runtime on BOTH Vercel and PiNet.
export async function initPiTestnet(): Promise<boolean> {
  if (!isPiSdkAvailable()) return false;
  if (initialized) return true;
  if (!initPromise) {
    initPromise = (async () => {
      try {
        console.log('PI INIT ON', typeof window !== 'undefined' ? window.location.hostname : 'ssr');
        await withTimeout(
          Promise.resolve(window.Pi!.init({ version: '2.0', sandbox: true })),
          5000,
          'Pi SDK initialization timed out'
        );
        initialized = true;
        return true;
      } catch (err) {
        initPromise = null;
        initialized = false;
        throw err;
      }
    })();
  }
  return initPromise;
}

export async function waitForPiSdk(timeoutMs = 4500): Promise<boolean> {
  if (isPiSdkAvailable()) {
    try {
      return await initPiTestnet();
    } catch {
      return false;
    }
  }
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 120));
    if (isPiSdkAvailable()) {
      try {
        return await initPiTestnet();
      } catch {
        return false;
      }
    }
  }
  return false;
}

function buildUnlockKey(itemType: string, itemId: number | string, planSlug?: string): string {
  return planSlug ? `${itemType}:${itemId}:${planSlug}` : `${itemType}:${itemId}`;
}

export function saveUnlockToken(
  itemType: 'course' | 'product' | 'service' | 'subscription',
  itemId: number,
  token: string | null | undefined,
  planSlug?: string
) {
  if (typeof window === 'undefined' || !token) return;
  try {
    const raw = window.localStorage.getItem(UNLOCK_TOKENS_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[buildUnlockKey(itemType, itemId, planSlug)] = token;
    window.localStorage.setItem(UNLOCK_TOKENS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage restrictions
  }
}

export function getUnlockToken(
  itemType: 'course' | 'product' | 'service' | 'subscription',
  itemId: number,
  planSlug?: string
): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(UNLOCK_TOKENS_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[buildUnlockKey(itemType, itemId, planSlug)] || null;
  } catch {
    return null;
  }
}

export interface PaymentReceiptRecord {
  paymentId: string;
  txid: string;
  amount: number;
  unlockToken?: string;
  savedAt: string;
}

export function savePaymentReceipt(
  itemType: 'course' | 'product' | 'service' | 'subscription',
  itemId: number,
  receipt: Omit<PaymentReceiptRecord, 'savedAt'>,
  planSlug?: string
) {
  if (typeof window === 'undefined' || !receipt.paymentId || !receipt.txid) return;
  try {
    const raw = window.localStorage.getItem(PAYMENT_RECEIPTS_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, PaymentReceiptRecord>) : {};
    map[buildUnlockKey(itemType, itemId, planSlug)] = {
      ...receipt,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(PAYMENT_RECEIPTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage restrictions
  }
}

export function getPaymentReceipt(
  itemType: 'course' | 'product' | 'service' | 'subscription',
  itemId: number,
  planSlug?: string
): PaymentReceiptRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PAYMENT_RECEIPTS_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, PaymentReceiptRecord>;
    return map[buildUnlockKey(itemType, itemId, planSlug)] || null;
  } catch {
    return null;
  }
}

export async function downloadVerifiedFile(params: {
  paymentId: string;
  txid: string;
  productId: number;
  itemType?: 'product' | 'course';
  fallbackFileName?: string;
}): Promise<string> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${API_BASE}/download`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        paymentId: params.paymentId,
        txid: params.txid,
        productId: params.productId,
        itemType: params.itemType === 'course' ? 'course' : 'product',
      }),
    });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errJson.error || `Download verification failed (${res.status}).`);
    }
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^";]+)"?/i);
    const fileName = match?.[1] || params.fallbackFileName || `IFIOK_Download_${params.productId}.pdf`;
    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 15000);
    return fileName;
  } finally {
    window.clearTimeout(timer);
  }
}

// Clear any stale payment tracking before starting a fresh payment attempt.
function clearOldPaymentState() {
  activePaymentId = null;
  try {
    window.sessionStorage.removeItem('ifiok_active_payment_id');
    window.localStorage.removeItem('ifiok_active_payment_id');
  } catch {
    // Ignore storage restrictions
  }
}

// Unified handler for any incomplete Pi payment discovered during authenticate():
// Complete directly via /api/pi/complete if txid exists, else cancel cleanly via /api/pi/cancel.
export async function handleIncompletePaymentFound(incomplete: PiIncompletePayment): Promise<void> {
  const paymentId = incomplete?.identifier;
  if (!paymentId) return;

  const productKey =
    typeof incomplete.metadata?.productKey === 'string' ? incomplete.metadata.productKey : undefined;
  const orderType =
    typeof incomplete.metadata?.orderType === 'string' ? incomplete.metadata.orderType : undefined;
  const referenceId = incomplete.metadata?.referenceId ? Number(incomplete.metadata.referenceId) : undefined;
  const quantity = incomplete.metadata?.quantity ? Number(incomplete.metadata.quantity) : undefined;
  const planSlug =
    typeof incomplete.metadata?.planSlug === 'string' ? incomplete.metadata.planSlug : undefined;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 9000);

  try {
    if (incomplete.transaction?.txid) {
      const txid = incomplete.transaction.txid;
      const res = await fetch(getPiApiUrl('complete'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          paymentId,
          txid,
          ...(productKey ? { productKey } : {}),
          ...(orderType ? { orderType } : {}),
          ...(referenceId ? { referenceId } : {}),
          ...(quantity ? { quantity } : {}),
          ...(planSlug ? { planSlug } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        unlockToken?: string;
      };
      if (
        res.ok &&
        data.ok !== false &&
        data.unlockToken &&
        orderType &&
        ['course', 'product', 'service', 'subscription'].includes(orderType)
      ) {
        saveUnlockToken(
          orderType as 'course' | 'product' | 'service' | 'subscription',
          referenceId || 0,
          data.unlockToken,
          planSlug
        );
      }
      return;
    }

    await fetch(getPiApiUrl('cancel'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ paymentId }),
    }).catch(() => undefined);
  } catch {
    // Keep authentication resilient even if stale incomplete payment cleanup fails
  } finally {
    window.clearTimeout(timer);
  }
}

// Badge-only non-blocking App Studio / backend profile sync.
// If this POST fails, log to console.log only — NEVER throw, NEVER show red error box, NEVER block payment.
function syncAppStudioBadgeNonBlocking(accessToken: string): void {
  if (typeof window === 'undefined' || !accessToken) return;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 10000);

  fetch(getPiAuthEndpoint(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accessToken }),
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) {
        console.log('[Pi App Studio Badge] Non-blocking badge verification status:', res.status);
        return;
      }
      const verifyData = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        ok?: boolean;
        uid?: string;
        username?: string;
        sessionToken?: string;
        piUser?: { uid?: string; username?: string };
      };
      const resolvedUid = verifyData.piUser?.uid || verifyData.uid || '';
      const resolvedUsername = verifyData.piUser?.username || verifyData.username || '';
      if ((verifyData.success || verifyData.ok) && resolvedUid && resolvedUsername) {
        const updatedSession: PiAuthSession = {
          username: resolvedUsername,
          uid: resolvedUid,
          accessToken,
          sessionToken: verifyData.sessionToken,
          connectedAt: runtimePiAuth?.connectedAt || new Date().toISOString(),
        };
        saveStoredPiAuth(updatedSession);
        sendTokenToAppStudio(accessToken, { uid: resolvedUid, username: resolvedUsername });
      }
    })
    .catch((err) => {
      console.log('[Pi App Studio Badge] Non-blocking sync skipped:', err instanceof Error ? err.message : String(err));
    })
    .finally(() => {
      window.clearTimeout(timeoutId);
    });
}

let inFlightConnectPromise: Promise<PiAuthSession> | null = null;

export async function connectWithPi(
  scopes: string[] = ['username', 'payments']
): Promise<PiAuthSession> {
  if (inFlightConnectPromise) {
    return inFlightConnectPromise;
  }

  inFlightConnectPromise = (async () => {
    try {
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.removeItem(PI_LOGGED_OUT_FLAG);
        } catch {
          // Ignore storage restriction
        }
      }

      const ready = await waitForPiSdk(3500);
      if (!ready || !window.Pi) {
        throw new Error(
          'Pi Browser not detected. Open https://ifiok-en.vercel.app inside Pi Browser'
        );
      }

      await initPiTestnet();

      const auth = await withTimeout(
        window.Pi.authenticate(scopes, handleIncompletePaymentFound),
        15000,
        'Pi Browser sign-in timed out. Please try again.'
      );
      if (scopes.includes('payments')) {
        paymentScopeAuthorized = true;
      }

      const accessToken = auth?.accessToken || '';
      if (!accessToken) {
        throw new Error('Pi Network did not return an accessToken');
      }

      const resolvedUid = (auth.user?.uid || runtimePiAuth?.uid || 'pi-pioneer').trim();
      const resolvedUsername = (auth.user?.username || runtimePiAuth?.username || 'pioneer').trim();
      const verifiedUser = { uid: resolvedUid, username: resolvedUsername };

      if (typeof window !== 'undefined') {
        window.__PI_ACCESS_TOKEN = accessToken;
        window.__PI_USER = verifiedUser;
        window.piAccessToken = accessToken;
        safeSetLocalStorage('pi_access_token', accessToken);
        safeSetLocalStorage('pi_user', JSON.stringify(verifiedUser));
      }

      const session: PiAuthSession = {
        username: verifiedUser.username,
        uid: verifiedUser.uid,
        accessToken,
        connectedAt: new Date().toISOString(),
      };

      saveStoredPiAuth(session);

      // App Studio / badge sync is strictly non-blocking and never delays or blocks payments
      try {
        startAppStudioHeartbeat();
        sendTokenToAppStudioNow();
        broadcastTokenToAppStudio(accessToken, verifiedUser);
      } catch (err) {
        console.log('[Pi App Studio] Bridge heartbeat notice:', err);
      }
      syncAppStudioBadgeNonBlocking(accessToken);

      return session;
    } finally {
      inFlightConnectPromise = null;
    }
  })();

  return inFlightConnectPromise;
}

let autoAuthAttempted = false;

export async function autoAuthenticatePi(): Promise<PiAuthSession | null> {
  if (typeof window === 'undefined' || autoAuthAttempted || inFlightConnectPromise) return runtimePiAuth;
  autoAuthAttempted = true;

  try {
    if (window.sessionStorage.getItem(PI_LOGGED_OUT_FLAG) === '1') {
      return null;
    }
  } catch {
    // Ignore storage restriction
  }

  return revalidateStoredPiAuth();
}

export async function logoutPi(): Promise<void> {
  appStudioCacheClearedOnce = true;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(PI_LOGGED_OUT_FLAG, '1');
    } catch {
      // Ignore storage restriction
    }
  }
  saveStoredPiAuth(null);
  clearCachedPiStorage();
  try {
    await window.Pi?.logout?.();
  } catch {
    // Ignore if Pi SDK does not expose logout in current WebView
  }
  await fetch(`${API_BASE}/auth/logout`, { method: 'POST' }).catch(() => undefined);
}

export async function revalidateStoredPiAuth(): Promise<PiAuthSession | null> {
  const cached = getStoredPiAuth();
  if (!cached?.accessToken) return null;
  syncAppStudioBadgeNonBlocking(cached.accessToken);
  return getStoredPiAuth();
}

export async function authenticateWithPi() {
  const session = await connectWithPi(['username', 'payments']);
  return apiRequest<{ user: unknown }>('/api/auth/pi', {
    method: 'POST',
    body: JSON.stringify({ accessToken: session.accessToken }),
  }).catch((err) => {
    console.log('[Pi Badge Sync] Optional session exchange skipped:', err);
    return { user: { pi_username: session.username, pi_uid: session.uid } };
  });
}

export interface TestnetPaymentSuccess {
  paymentId: string;
  txid: string;
  username: string;
  amount: number;
  unlockToken?: string;
}

export class PiPaymentCancelledError extends Error {
  paymentId: string;
  constructor(paymentId: string, message = 'Cancelled') {
    super(message);
    this.name = 'PiPaymentCancelledError';
    this.paymentId = paymentId;
  }
}

export interface ExecutePiPaymentOptions {
  productKey?: 'test' | 'certificate' | 'boost' | 'circle' | 'care' | 'card' | 'course' | 'product' | 'service' | 'subscription' | 'cart';
  orderType?: 'product' | 'course' | 'service' | 'subscription' | 'test' | 'cart';
  referenceId?: number;
  quantity?: number;
  planSlug?: string;
  itemTitle?: string;
  orderId?: string;
  amount: number;
  memo: string;
  metadata?: Record<string, unknown>;
  signal?: AbortSignal;
  onStatusUpdate?: (msg: string) => void;
}

/**
 * Unified IFIOK-EN Pi Testnet Payment Engine:
 * Exact sequence (zero backend calls before Pi.createPayment):
 * a) await Pi.init({ version: '2.0', sandbox: true })
 * b) If not already signed in with payments scope: await Pi.authenticate(['username', 'payments'], onIncompletePaymentFound)
 * c) await Pi.createPayment({ amount, memo, metadata }, { onReadyForServerApproval, onReadyForServerCompletion, onCancel, onError })
 */
export async function executePiPayment(options: ExecutePiPaymentOptions): Promise<TestnetPaymentSuccess> {
  if (options.signal?.aborted) {
    throw new Error('Payment request timed out. Tap to try again.');
  }

  clearOldPaymentState();

  const sdkReady = await waitForPiSdk(3500);
  if (!sdkReady || !window.Pi) {
    throw new Error(
      'Pi SDK requires Pi Browser. Open https://ifiok-en.vercel.app inside Pi Browser to complete Pi Testnet payment.'
    );
  }

  // a) Initialize Pi SDK in Testnet / Sandbox mode
  await initPiTestnet();

  if (options.signal?.aborted) {
    throw new Error('Payment request timed out. Tap to try again.');
  }

  // b) Authenticate ONLY if not already signed in with payments scope — NO backend call before createPayment
  let session = runtimePiAuth;
  if (!session || !paymentScopeAuthorized) {
    options.onStatusUpdate?.('Authenticating with Pi...');
    const auth = await withTimeout(
      window.Pi.authenticate(['username', 'payments'], handleIncompletePaymentFound),
      15000,
      'Pi authentication timed out or was cancelled'
    );
    const accessToken = auth?.accessToken || '';
    if (!accessToken) {
      throw new Error('Pi Network authentication was cancelled or returned no accessToken.');
    }
    paymentScopeAuthorized = true;
    session = {
      username: (auth.user?.username || runtimePiAuth?.username || 'pioneer').trim(),
      uid: (auth.user?.uid || runtimePiAuth?.uid || 'pi-pioneer').trim(),
      accessToken,
      connectedAt: new Date().toISOString(),
    };
    saveStoredPiAuth(session);
  }

  if (options.signal?.aborted) {
    throw new Error('Payment request timed out. Tap to try again.');
  }

  const verifiedUsername = session.username;
  options.onStatusUpdate?.('Processing Pi Payment...');

  const paymentMetadata: Record<string, unknown> = {
    app: 'ifiok-en',
    direction: 'user_to_app',
    environment: 'testnet',
    ...(options.itemTitle ? { product: options.itemTitle } : {}),
    ...(options.orderType ? { type: options.orderType, orderType: options.orderType } : {}),
    orderId: options.orderId || `ifiok-${Date.now()}`,
    ...(options.productKey ? { productKey: options.productKey } : {}),
    ...(options.referenceId !== undefined ? { referenceId: options.referenceId } : {}),
    ...(options.quantity ? { quantity: options.quantity } : {}),
    ...(options.planSlug ? { planSlug: options.planSlug } : {}),
    ...(options.metadata ?? {}),
  };

  // c) Open Pi Payment popup directly
  return new Promise<TestnetPaymentSuccess>((resolve, reject) => {
    let settled = false;
    let completionStarted = false;

    const cleanupSignal = () => {
      if (options.signal) {
        options.signal.removeEventListener('abort', handleAbort);
      }
    };

    const safeReject = (err: Error) => {
      if (!settled) {
        settled = true;
        activePaymentId = null;
        cleanupSignal();
        reject(err);
      }
    };

    const safeResolve = (result: TestnetPaymentSuccess) => {
      if (!settled) {
        settled = true;
        activePaymentId = null;
        cleanupSignal();
        resolve(result);
      }
    };

    const handleAbort = () => {
      if (!completionStarted) {
        safeReject(new Error('Pi payment popup timed out after 15 seconds'));
      }
    };

    if (options.signal) {
      if (options.signal.aborted) {
        handleAbort();
        return;
      }
      options.signal.addEventListener('abort', handleAbort, { once: true });
    }

    const approveOnce = async (paymentId: string): Promise<void> => {
      if (approvedPaymentIds.has(paymentId)) {
        return;
      }
      const existingFlight = inFlightApprovals.get(paymentId);
      if (existingFlight) {
        return existingFlight;
      }

      const promise = (async () => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 4500);
        try {
          const res = await fetch(getPiApiUrl('approve'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({ paymentId }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            error?: string;
          };
          if (!res.ok || data.ok === false) {
            throw new Error(data.error || `Server approval failed (${res.status}).`);
          }
          approvedPaymentIds.add(paymentId);
        } catch (err) {
          throw err instanceof DOMException && err.name === 'AbortError'
            ? new Error('Server approval request timed out. Please try again.')
            : err instanceof Error
              ? err
              : new Error(String(err));
        } finally {
          window.clearTimeout(timer);
          inFlightApprovals.delete(paymentId);
        }
      })();

      inFlightApprovals.set(paymentId, promise);
      return promise;
    };

    try {
      window.Pi!.createPayment(
        {
          amount: Number(options.amount),
          memo: options.memo.slice(0, 120),
          metadata: paymentMetadata,
        },
        {
          onReadyForServerApproval: async (paymentId: string) => {
            activePaymentId = paymentId;
            options.onStatusUpdate?.('Approving on IFIOK-EN server...');
            try {
              await approveOnce(paymentId);
            } catch (err) {
              const finalErr = err instanceof Error ? err : new Error(String(err));
              safeReject(finalErr);
              throw finalErr;
            }
          },
          onReadyForServerCompletion: async (paymentId: string, txid: string) => {
            completionStarted = true;
            if (!txid) {
              safeReject(new Error('Missing blockchain transaction ID (txid) from Pi Wallet.'));
              return;
            }
            options.onStatusUpdate?.('Completing Testnet Payment...');
            const controller = new AbortController();
            const timer = window.setTimeout(() => controller.abort(), 12000);
            try {
              const res = await fetch(getPiApiUrl('complete'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({
                  paymentId,
                  txid,
                  ...(options.productKey ? { productKey: options.productKey } : {}),
                  ...(options.orderType ? { orderType: options.orderType } : {}),
                  ...(options.referenceId !== undefined ? { referenceId: options.referenceId } : {}),
                  ...(options.quantity ? { quantity: options.quantity } : {}),
                  ...(options.planSlug ? { planSlug: options.planSlug } : {}),
                  ...(Array.isArray(options.metadata?.items) ? { items: options.metadata.items } : {}),
                }),
              });
              const data = (await res.json().catch(() => ({}))) as {
                ok?: boolean;
                paymentId?: string;
                txid?: string;
                username?: string;
                amount?: number;
                unlockToken?: string | null;
                error?: string;
              };
              if (!res.ok || data.ok === false) {
                throw new Error(data.error || `Server completion failed (${res.status}).`);
              }

              const verifiedPaymentId = data.paymentId || paymentId;
              const verifiedTxid = data.txid || txid;
              const verifiedAmount = data.amount ?? options.amount;

              if (
                data.unlockToken &&
                options.orderType &&
                ['course', 'product', 'service', 'subscription'].includes(options.orderType)
              ) {
                saveUnlockToken(
                  options.orderType as 'course' | 'product' | 'service' | 'subscription',
                  options.referenceId || 0,
                  data.unlockToken,
                  options.planSlug
                );
              }

              if (
                options.orderType &&
                ['course', 'product', 'service', 'subscription'].includes(options.orderType) &&
                options.referenceId !== undefined
              ) {
                savePaymentReceipt(
                  options.orderType as 'course' | 'product' | 'service' | 'subscription',
                  options.referenceId,
                  {
                    paymentId: verifiedPaymentId,
                    txid: verifiedTxid,
                    amount: verifiedAmount,
                    unlockToken: data.unlockToken ?? undefined,
                  },
                  options.planSlug
                );
              }

              if (options.orderType === 'cart' && Array.isArray(options.metadata?.items)) {
                for (const entry of options.metadata.items) {
                  const idNum = Number((entry as { id?: unknown }).id || 0);
                  if (idNum > 0) {
                    savePaymentReceipt('product', idNum, {
                      paymentId: verifiedPaymentId,
                      txid: verifiedTxid,
                      amount: verifiedAmount,
                    });
                  }
                }
              }

              safeResolve({
                paymentId: verifiedPaymentId,
                txid: verifiedTxid,
                username: data.username || verifiedUsername,
                amount: verifiedAmount,
                unlockToken: data.unlockToken ?? undefined,
              });
            } catch (err) {
              const finalErr =
                err instanceof DOMException && err.name === 'AbortError'
                  ? new Error('Server completion timed out. Please try again.')
                  : err instanceof Error
                    ? err
                    : new Error(String(err));
              safeReject(finalErr);
            } finally {
              window.clearTimeout(timer);
            }
          },
          onCancel: (paymentId: string) => {
            const targetId = paymentId || activePaymentId || '';
            activePaymentId = null;
            if (targetId) {
              const controller = new AbortController();
              const timer = window.setTimeout(() => controller.abort(), 5000);
              fetch(getPiApiUrl('cancel'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({ paymentId: targetId }),
              })
                .catch(() => undefined)
                .finally(() => window.clearTimeout(timer));
            }
            safeReject(new PiPaymentCancelledError(targetId, 'Cancelled by user'));
          },
          onError: (error: Error, payment?: unknown) => {
            console.error('[PI PAYMENT ERROR]', error, payment);
            safeReject(new Error(error?.message || 'Unable to process Pi Testnet payment. Please try again.'));
          },
        }
      );
    } catch (err) {
      safeReject(err instanceof Error ? err : new Error('Failed to start Pi Testnet payment.'));
    }
  });
}

export async function runPiTestnetTestPayment(onStatusUpdate?: (msg: string) => void): Promise<TestnetPaymentSuccess> {
  return executePiPayment({
    productKey: 'test',
    orderType: 'test',
    amount: 0.01,
    memo: 'IFIOK-EN Pi Testnet Check',
    metadata: { type: 'testnet_test' },
    onStatusUpdate,
  });
}

export interface PaymentIntentPayload {
  orderType: 'product' | 'course' | 'service' | 'subscription';
  referenceId: number;
  quantity?: number;
  brief?: string;
  planSlug?: string;
  shippingInfo?: Record<string, string>;
  expectedFree?: boolean;
  itemTitle?: string;
  unitPricePi?: number;
  signal?: AbortSignal;
}

export interface PaymentFlowResult {
  status: 'free_enrolled' | 'completed';
  message: string;
  txid?: string;
  orderId?: number;
  unlockToken?: string;
}

export async function startPiPaymentFlow(payload: PaymentIntentPayload): Promise<PaymentFlowResult> {
  // Free courses unlock immediately without creating a Pi payment
  if (payload.orderType === 'course' && payload.expectedFree) {
    const course = SEED_COURSES.find((c) => c.id === payload.referenceId);
    const title = course?.title || payload.itemTitle || `Course #${payload.referenceId}`;
    try {
      const intent = await apiRequest<{
        freeEnrolled?: boolean;
        message?: string;
        unlockToken?: string;
      }>('/api/payments/create-intent', {
        method: 'POST',
        body: JSON.stringify({
          orderType: 'course',
          referenceId: payload.referenceId,
        }),
      });
      if (intent.unlockToken) {
        saveUnlockToken('course', payload.referenceId, intent.unlockToken);
      }
      if (intent.freeEnrolled) {
        return {
          status: 'free_enrolled',
          message: intent.message || `Enrolled in free course "${title}".`,
          unlockToken: intent.unlockToken,
        };
      }
    } catch {
      // Fall back cleanly on public/serverless sessions without blocking free enrolment
    }
    return {
      status: 'free_enrolled',
      message: `Enrolled in free course "${title}". Open Virtual Classroom to start learning.`,
    };
  }

  let amount = 0;
  let memo = payload.itemTitle || 'IFIOK-EN Payment';
  let resolvedItemTitle = payload.itemTitle || '';
  const qty = Math.max(1, Math.min(20, Math.floor(Number(payload.quantity) || 1)));

  if (payload.orderType === 'course') {
    const course = SEED_COURSES.find((c) => c.id === payload.referenceId);
    const price = course ? Number(course.price_pi) : Number(payload.unitPricePi || 0);
    if (!price || price <= 0) {
      throw new Error('Selected course price is unavailable for Pi checkout.');
    }
    amount = Number(price.toFixed(4));
    resolvedItemTitle = course?.title || payload.itemTitle || `Course #${payload.referenceId}`;
    memo = `Course Enrolment: ${resolvedItemTitle}`;
  } else if (payload.orderType === 'product') {
    const prod = SEED_MARKET_LISTINGS.find((p) => p.id === payload.referenceId);
    const unitPrice = prod ? Number(prod.price_pi) : Number(payload.unitPricePi || 0);
    if (!unitPrice || unitPrice <= 0) {
      throw new Error('Selected product price is unavailable for Pi checkout.');
    }
    const subtotal = unitPrice * qty;
    const feePct = Number(DEFAULT_PLATFORM_SETTINGS.marketplaceCommissionPct || 5);
    amount = Number((subtotal + (subtotal * feePct) / 100).toFixed(4));
    resolvedItemTitle = prod?.title || payload.itemTitle || `Product #${payload.referenceId}`;
    memo = `${resolvedItemTitle} (x${qty})`;
  } else if (payload.orderType === 'service') {
    if (!payload.brief || payload.brief.trim().length < 5) {
      throw new Error('Please include a short project brief (at least 5 characters).');
    }
    const svc = SEED_FREELANCE_SERVICES.find((s) => s.id === payload.referenceId);
    const basePrice = svc ? Number(svc.price_pi) : Number(payload.unitPricePi || 0);
    if (!basePrice || basePrice <= 0) {
      throw new Error('Selected freelance service price is unavailable for Pi checkout.');
    }
    const escrowPct = Number(DEFAULT_PLATFORM_SETTINGS.freelanceCommissionPct || 8);
    amount = Number((basePrice + (basePrice * escrowPct) / 100).toFixed(4));
    resolvedItemTitle = svc?.title || payload.itemTitle || `Service #${payload.referenceId}`;
    memo = `Freelance Service: ${resolvedItemTitle}`;
  } else if (payload.orderType === 'subscription') {
    const prices: Record<string, number> = {
      pro_creator: Number(DEFAULT_PLATFORM_SETTINGS.subscriptionProPi || 12),
      verified_business: Number(DEFAULT_PLATFORM_SETTINGS.subscriptionBusinessPi || 35),
      enterprise: Number(DEFAULT_PLATFORM_SETTINGS.subscriptionEnterprisePi || 90),
    };
    const subPrice = payload.planSlug ? prices[payload.planSlug] : 0;
    if (!subPrice) {
      throw new Error('Invalid subscription plan selected.');
    }
    amount = Number(subPrice.toFixed(4));
    resolvedItemTitle = `IFIOK-EN Subscription (${(payload.planSlug || '').replace('_', ' ')})`;
    memo = resolvedItemTitle;
  }

  const receipt = await executePiPayment({
    productKey: payload.orderType,
    orderType: payload.orderType,
    referenceId: payload.referenceId,
    quantity: qty,
    planSlug: payload.planSlug,
    itemTitle: resolvedItemTitle,
    orderId: `ifiok-${payload.orderType}-${payload.referenceId}-${Date.now()}`,
    amount,
    memo,
    signal: payload.signal,
  });

  return {
    status: 'completed',
    message: `Testnet Pi payment verified and completed (TXID ${receipt.txid.slice(0, 12)}...).`,
    txid: receipt.txid,
    unlockToken: receipt.unlockToken,
  };
}
