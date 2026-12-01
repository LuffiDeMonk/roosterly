import crypto from 'node:crypto';
import { getJwtSecret } from '../middleware/auth.js';

export const OAUTH_STATE_COOKIE_NAME = 'roosterly_oauth_state';
export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export interface OAuthStatePayload {
  nonce: string;
  mode: 'login' | 'register';
  isPopup: boolean;
  redirectUrl: string;
  teamCode?: string;
  organizationName?: string;
  exp: number;
}

export interface CreateOAuthStateInput {
  mode?: 'login' | 'register';
  isPopup?: boolean;
  redirectUrl?: string | null;
  teamCode?: string;
  organizationName?: string;
}

const AUTH_PREFIXES = ['/login', '/register'];

/**
 * Restricts post-auth redirect URLs to safe internal relative paths.
 */
export function sanitizeRedirectUrl(
  url?: string | null,
  fallback = '/roster'
): string {
  if (!url || typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }
  if (AUTH_PREFIXES.some((prefix) => trimmed.startsWith(prefix))) {
    return fallback;
  }
  return trimmed;
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getJwtSecret())
    .update(encodedPayload)
    .digest('base64url');
}

function constantTimeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Generates an HMAC-signed OAuth state token bound to a cryptographic nonce stored in an httpOnly cookie.
 */
export function createSignedOAuthState(input: CreateOAuthStateInput): {
  state: string;
  nonce: string;
} {
  const nonce = crypto.randomBytes(16).toString('base64url');
  const payload: OAuthStatePayload = {
    nonce,
    mode: input.mode === 'register' ? 'register' : 'login',
    isPopup: input.isPopup !== false,
    redirectUrl: sanitizeRedirectUrl(input.redirectUrl, '/roster'),
    ...(input.teamCode?.trim() ? { teamCode: input.teamCode.trim().toUpperCase() } : {}),
    ...(input.organizationName?.trim()
      ? { organizationName: input.organizationName.trim() }
      : {}),
    exp: Date.now() + OAUTH_STATE_TTL_MS,
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(encoded);
  return {
    state: `${encoded}.${signature}`,
    nonce,
  };
}

/**
 * Verifies the HMAC signature, expiry, and httpOnly cookie nonce for an OAuth callback state.
 */
export function verifySignedOAuthState(
  state?: string | null,
  cookieNonce?: string | null
): OAuthStatePayload | null {
  if (!state || !cookieNonce || typeof state !== 'string') {
    return null;
  }

  const parts = state.split('.');
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSignature = signPayload(encoded);
  if (!constantTimeMatch(signature, expectedSignature)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as OAuthStatePayload;

    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    if (!parsed.nonce || !constantTimeMatch(parsed.nonce, cookieNonce)) {
      return null;
    }

    return {
      ...parsed,
      redirectUrl: sanitizeRedirectUrl(parsed.redirectUrl, '/roster'),
    };
  } catch {
    return null;
  }
}
