import type { Request } from 'express';

const getFirstHeaderValue = (value?: string | string[]): string | undefined => {
  if (!value) return undefined;
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.split(',')[0]?.trim();
};

const isLoopbackHost = (host: string): boolean =>
  host.includes('localhost') || host.includes('127.0.0.1');

/**
 * Determines whether the incoming request is served over HTTPS on a public domain.
 */
export function isHttpsRequest(req?: Request): boolean {
  if (!req) {
    return process.env.NODE_ENV === 'production';
  }
  const host =
    getFirstHeaderValue(req.headers['x-forwarded-host']) ||
    req.get('host') ||
    '';
  if (isLoopbackHost(host)) {
    return false;
  }
  const forwardedProto = getFirstHeaderValue(req.headers['x-forwarded-proto']);
  return (
    process.env.NODE_ENV === 'production' &&
    (req.secure || forwardedProto === 'https' || req.protocol === 'https')
  );
}

/**
 * Resolves the canonical public origin URL for OAuth callbacks.
 * Prioritizes explicit APP_URL/PUBLIC_APP_URL, proxy headers (Vite/Vercel), then request host.
 */
export function getRequestOrigin(req: Request): string {
  const envUrl = process.env.PUBLIC_APP_URL || process.env.APP_URL;
  if (
    envUrl &&
    !envUrl.includes('localhost') &&
    !envUrl.includes('127.0.0.1') &&
    !envUrl.includes('0.0.0.0')
  ) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  const forwardedHost =
    getFirstHeaderValue(req.headers['x-forwarded-host']) ||
    getFirstHeaderValue(req.headers.host) ||
    req.get('host');
  const forwardedProto = getFirstHeaderValue(req.headers['x-forwarded-proto']);

  if (forwardedHost && !forwardedHost.includes('0.0.0.0')) {
    const isLocal = isLoopbackHost(forwardedHost);
    const proto = isLocal
      ? 'http'
      : forwardedProto ||
        req.protocol ||
        (process.env.NODE_ENV === 'production' ? 'https' : 'http');
    return `${proto}://${forwardedHost}`.replace(/\/+$/, '');
  }

  if (envUrl && !envUrl.includes('0.0.0.0')) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  return 'http://localhost:5173';
}
