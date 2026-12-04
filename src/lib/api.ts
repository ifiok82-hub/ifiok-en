export const API_BASE = 'https://ifiok-en.vercel.app/api';

export function resolveApiUrl(url: string): string {
  if (url.startsWith('/api/')) {
    return `${API_BASE}${url.slice(4)}`;
  }
  if (url === '/api') {
    return API_BASE;
  }
  return url;
}

function getStoredPiHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const out: Record<string, string> = {};
  const runtime = window.__IFIOK_RUNTIME_PI_AUTH;
  if (runtime?.sessionToken) out.Authorization = `Bearer ${runtime.sessionToken}`;
  if (runtime?.accessToken) out['x-pi-access-token'] = runtime.accessToken;

  try {
    const raw = window.localStorage.getItem('pi_auth') || window.localStorage.getItem('ifiok_pi_auth');
    if (raw) {
      const parsed = JSON.parse(raw) as { accessToken?: string; sessionToken?: string };
      if (!out.Authorization && parsed.sessionToken) out.Authorization = `Bearer ${parsed.sessionToken}`;
      if (!out['x-pi-access-token'] && parsed.accessToken) out['x-pi-access-token'] = parsed.accessToken;
    }
    if (!out['x-pi-access-token']) {
      const fallbackToken = window.__PI_ACCESS_TOKEN || window.localStorage.getItem('pi_access_token') || '';
      if (fallbackToken) out['x-pi-access-token'] = fallbackToken;
    }
  } catch {
    if (!out['x-pi-access-token'] && window.__PI_ACCESS_TOKEN) {
      out['x-pi-access-token'] = window.__PI_ACCESS_TOKEN;
    }
  }
  return out;
}

export async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const targetUrl = resolveApiUrl(url);
  const isVercelApi = url.startsWith('/api') || targetUrl.startsWith(API_BASE);
  const piHeaders = isVercelApi ? getStoredPiHeaders() : {};
  const headers: Record<string, string> = {
    ...piHeaders,
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const isSameOrigin =
    typeof window !== 'undefined' && targetUrl.startsWith(window.location.origin);

  const res = await fetch(targetUrl, {
    ...options,
    headers,
    credentials: isSameOrigin ? 'include' : 'omit',
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    // Non-JSON response
  }

  if (!res.ok) {
    const message = typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data as T;
}
