import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Membership } from '../models/Membership.js';
import { generateToken, extractToken } from '../middleware/auth.js';
import { formatUser } from '../utils/format-user.js';
import { getRequestOrigin, isHttpsRequest } from '../utils/oauth-origin.js';
import {
  OAUTH_STATE_COOKIE_NAME,
  OAUTH_STATE_TTL_MS,
  createSignedOAuthState,
  verifySignedOAuthState,
  sanitizeRedirectUrl,
} from '../utils/oauth-state.js';
import { applyPostRegistrationOnboarding } from '../services/auth/onboarding.service.js';
import {
  googleOauthService,
  OAuthServiceError,
} from '../services/oauth/index.js';

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  teamCode: z.string().optional(),
  organizationName: z.string().optional(),
  orgName: z.string().optional(),
  role: z.enum(['NURSE', 'DOCTOR', 'SUPERVISOR', 'STAFF']).optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2).optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  phone: z.string().optional(),
  avatar: z.string().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export const googleCallbackSchema = z.object({
  code: z.string().min(1, 'Authorization code is required'),
  state: z.string().optional(),
});

export const updateOnboardingSchema = z.object({
  triggered: z.boolean().optional(),
  completed: z.boolean().optional(),
  dismissed: z.boolean().optional(),
  completedSteps: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
  reset: z.boolean().optional(),
});

export const AUTH_COOKIE_NAME = 'roosterly_token';
export const AUTH_HINT_COOKIE_NAME = 'roosterly_has_session';
const AUTH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const getBaseCookieOptions = (req?: Request) => ({
  secure: isHttpsRequest(req),
  sameSite: 'lax' as const,
  path: '/',
});

export const setAuthCookie = (
  res: Response,
  token: string,
  req?: Request
): void => {
  const baseOptions = getBaseCookieOptions(req);
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...baseOptions,
    httpOnly: true,
    maxAge: AUTH_COOKIE_MAX_AGE_MS,
  });
  // Non-sensitive session flag so public routes know whether to call /api/auth/me.
  res.cookie(AUTH_HINT_COOKIE_NAME, '1', {
    ...baseOptions,
    httpOnly: false,
    maxAge: AUTH_COOKIE_MAX_AGE_MS,
  });
};

export const clearAuthCookie = (res: Response, req?: Request): void => {
  const baseOptions = getBaseCookieOptions(req);
  res.clearCookie(AUTH_COOKIE_NAME, {
    ...baseOptions,
    httpOnly: true,
  });
  res.clearCookie(AUTH_HINT_COOKIE_NAME, {
    ...baseOptions,
    httpOnly: false,
  });
};

const safeJsonForInlineScript = (value: unknown): string =>
  JSON.stringify(value).replace(/</g, '\\u003c');

interface OAuthCallbackHtmlOptions {
  ok: boolean;
  isPopup: boolean;
  targetUrl: string;
  fallbackPath: string;
  user?: unknown;
  memberships?: unknown[];
  error?: string;
}

/**
 * Renders a lightweight self-closing HTML document that delivers OAuth completion
 * via BroadcastChannel and origin-locked window.opener.postMessage without using localStorage.
 */
function renderOAuthCallbackHtml(options: OAuthCallbackHtmlOptions): string {
  const {
    ok,
    isPopup,
    targetUrl,
    fallbackPath,
    user = null,
    memberships = [],
    error = 'Authentication failed.',
  } = options;

  const fallbackRedirect = ok
    ? `/login?oauth=google&redirect=${encodeURIComponent(targetUrl)}`
    : `${fallbackPath}?error=${encodeURIComponent(error)}`;

  const messagePayload = ok
    ? {
        type: 'GOOGLE_AUTH_SUCCESS',
        user,
        memberships,
        targetUrl,
      }
    : {
        type: 'GOOGLE_AUTH_ERROR',
        error,
      };

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${ok ? 'Authentication Complete' : 'Authentication Error'}</title></head>
<body style="background:#ffffff;margin:0;padding:0;">
<script>
  (function() {
    try {
      var payload = ${safeJsonForInlineScript(messagePayload)};
      var fallbackRedirect = ${safeJsonForInlineScript(fallbackRedirect)};
      var isPopup = ${safeJsonForInlineScript(isPopup)};

      try {
        if (typeof BroadcastChannel !== 'undefined') {
          var bc = new BroadcastChannel('google_auth_channel');
          bc.postMessage(payload);
          bc.close();
        }
      } catch (e) {}

      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(payload, window.location.origin);
        }
      } catch (e) {}

      if (isPopup || (window.opener && !window.opener.closed)) {
        try { window.close(); } catch (e) {}
        setTimeout(function() {
          try { window.close(); } catch (e) {}
          setTimeout(function() {
            window.location.replace(fallbackRedirect);
          }, 500);
        }, 50);
      } else {
        window.location.replace(fallbackRedirect);
      }
    } catch (e) {
      try { window.close(); } catch (_) {}
    }
  })();
</script>
</body>
</html>`;
}

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      name,
      firstName,
      lastName,
      email,
      password,
      teamCode,
      organizationName,
      orgName,
      role,
    } = req.body;
    const orgTargetName = organizationName || orgName;

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const userRole = role || 'STAFF';
    const computedName =
      (name || `${firstName || ''} ${lastName || ''}`).trim() || 'Staff User';

    const user = await User.create({
      name: computedName,
      email: email.toLowerCase(),
      passwordHash,
      roles: [userRole],
      status: 'ACTIVE',
      isEmailVerified: false,
      preferences: {
        theme: 'system',
        notifications: { email: true, inApp: true, push: true },
        onboarding: {
          triggered: false,
          completed: false,
          dismissed: false,
          completedSteps: [],
        },
      },
    });

    const assignedMembership = await applyPostRegistrationOnboarding({
      user,
      teamCode,
      organizationName: orgTargetName,
      userRole,
    });

    const token = generateToken(user);
    setAuthCookie(res, token, req);
    const memberships = assignedMembership ? [assignedMembership] : [];

    res.status(201).json({
      success: true,
      message: 'Account registered successfully',
      user: formatUser(user),
      memberships,
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() }).select(
      '+passwordHash'
    );
    if (!user || !user.passwordHash) {
      res
        .status(401)
        .json({ success: false, message: 'Invalid email or password' });
      return;
    }

    if (user.status !== 'ACTIVE') {
      res.status(403).json({
        success: false,
        message: 'Account is currently inactive or suspended',
      });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res
        .status(401)
        .json({ success: false, message: 'Invalid email or password' });
      return;
    }

    const memberships = await Membership.find({ userId: user._id })
      .populate('teamId', 'name code tier status department settings')
      .populate('organizationId', 'name code timezone tier');

    const token = generateToken(user);
    setAuthCookie(res, token, req);

    res.json({
      success: true,
      message: 'Logged in successfully',
      user: formatUser(user),
      memberships,
    });
  } catch (error) {
    next(error);
  }
};

export const initiateGoogleOAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const mode = req.query.mode === 'register' ? 'register' : 'login';
    const isPopup = req.query.popup !== 'false';
    const shouldRedirect = req.query.redirect === 'true';
    const redirectUrl = sanitizeRedirectUrl(
      typeof req.query.redirectUrl === 'string' ? req.query.redirectUrl : null,
      '/roster'
    );
    const teamCode =
      typeof req.query.teamCode === 'string' ? req.query.teamCode : undefined;
    const organizationName =
      typeof req.query.organizationName === 'string'
        ? req.query.organizationName
        : undefined;

    const isConfigured = googleOauthService.isConfigured();

    if (!isConfigured) {
      const errorMsg =
        'Google Sign-In is not configured on the server. Please contact your administrator.';
      if (shouldRedirect) {
        res
          .status(200)
          .type('html')
          .send(
            renderOAuthCallbackHtml({
              ok: false,
              isPopup,
              targetUrl: redirectUrl,
              fallbackPath: mode === 'register' ? '/register' : '/login',
              error: errorMsg,
            })
          );
        return;
      }
      res.status(503).json({
        success: false,
        isConfigured: false,
        message: errorMsg,
      });
      return;
    }

    const origin = getRequestOrigin(req);
    const { state, nonce } = createSignedOAuthState({
      mode,
      isPopup,
      redirectUrl,
      teamCode,
      organizationName,
    });

    res.cookie(OAUTH_STATE_COOKIE_NAME, nonce, {
      httpOnly: true,
      secure: isHttpsRequest(req),
      sameSite: 'lax',
      maxAge: OAUTH_STATE_TTL_MS,
      path: '/',
    });

    const url = googleOauthService.getGoogleAuthUrl(state, origin);

    if (shouldRedirect) {
      res.redirect(url);
      return;
    }

    res.json({
      success: true,
      url,
      isConfigured: true,
    });
  } catch (error) {
    next(error);
  }
};

export const handleGoogleOAuthCallback = async (
  req: Request,
  res: Response
): Promise<void> => {
  const code = typeof req.query.code === 'string' ? req.query.code : undefined;
  const oauthError =
    typeof req.query.error === 'string' ? req.query.error : undefined;
  const rawState =
    typeof req.query.state === 'string' ? req.query.state : undefined;
  const cookieNonce =
    typeof req.cookies?.[OAUTH_STATE_COOKIE_NAME] === 'string'
      ? req.cookies[OAUTH_STATE_COOKIE_NAME]
      : undefined;

  res.clearCookie(OAUTH_STATE_COOKIE_NAME, {
    httpOnly: true,
    secure: isHttpsRequest(req),
    sameSite: 'lax',
    path: '/',
  });

  const verifiedState = verifySignedOAuthState(rawState, cookieNonce);
  const isPopup = verifiedState?.isPopup ?? req.query.popup !== 'false';
  const targetUrl = verifiedState?.redirectUrl || '/roster';
  const fallbackPath =
    verifiedState?.mode === 'register' ? '/register' : '/login';

  if (oauthError) {
    const errorMsg =
      oauthError === 'access_denied'
        ? 'Google sign-in was cancelled.'
        : `Google sign-in error: ${oauthError}`;
    res
      .status(200)
      .type('html')
      .send(
        renderOAuthCallbackHtml({
          ok: false,
          isPopup,
          targetUrl,
          fallbackPath,
          error: errorMsg,
        })
      );
    return;
  }

  if (!verifiedState) {
    res
      .status(200)
      .type('html')
      .send(
        renderOAuthCallbackHtml({
          ok: false,
          isPopup,
          targetUrl: '/roster',
          fallbackPath: '/login',
          error:
            'Google sign-in session expired or failed security validation. Please try again.',
        })
      );
    return;
  }

  if (!code) {
    res
      .status(200)
      .type('html')
      .send(
        renderOAuthCallbackHtml({
          ok: false,
          isPopup,
          targetUrl,
          fallbackPath,
          error: 'No authorization code was returned by Google.',
        })
      );
    return;
  }

  try {
    const origin = getRequestOrigin(req);
    const profile = await googleOauthService.exchangeCodeForGoogleUser(
      code,
      origin
    );
    const result = await googleOauthService.provisionOrLinkGoogleUser(profile, {
      teamCode: verifiedState.teamCode,
      organizationName: verifiedState.organizationName,
    });

    setAuthCookie(res, result.token, req);

    res
      .status(200)
      .type('html')
      .send(
        renderOAuthCallbackHtml({
          ok: true,
          isPopup,
          targetUrl,
          fallbackPath,
          user: result.user,
          memberships: result.memberships,
        })
      );
  } catch (err: any) {
    console.error('[GOOGLE OAUTH CALLBACK ERROR]', err);
    const errorMsg =
      err?.message || 'Failed to complete Google authentication.';
    res
      .status(200)
      .type('html')
      .send(
        renderOAuthCallbackHtml({
          ok: false,
          isPopup,
          targetUrl,
          fallbackPath,
          error: errorMsg,
        })
      );
  }
};

export const exchangeGoogleCode = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { code } = req.body;
    const origin = getRequestOrigin(req);
    const profile = await googleOauthService.exchangeCodeForGoogleUser(
      code,
      origin
    );
    const result = await googleOauthService.provisionOrLinkGoogleUser(profile);

    setAuthCookie(res, result.token, req);

    res.json({
      success: true,
      message: result.isNewUser
        ? 'Google account registered and logged in successfully'
        : 'Logged in with Google successfully',
      user: result.user,
      memberships: result.memberships,
      isNewUser: result.isNewUser,
    });
  } catch (err) {
    if (err instanceof OAuthServiceError) {
      res.status(err.status).json({
        success: false,
        message: err.message,
      });
      return;
    }
    next(err);
  }
};

export const getMe = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      clearAuthCookie(res, req);
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    const memberships = await Membership.find({ userId: user._id })
      .populate('teamId', 'name code tier status department settings')
      .populate('organizationId', 'name code timezone tier');

    // Refresh httpOnly cookie silently when authenticated via cookie/header
    const currentToken = extractToken(req);
    if (currentToken) {
      setAuthCookie(res, currentToken, req);
    }

    res.json({
      success: true,
      user: formatUser(user),
      memberships,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { name, firstName, lastName, phone, avatar } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    if (name || firstName || lastName) {
      user.name = (name || `${firstName || ''} ${lastName || ''}`).trim();
    }
    if (phone !== undefined) user.phone = phone;
    if (avatar !== undefined) user.avatar = avatar;

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: formatUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    if (!user.passwordHash) {
      res.status(400).json({
        success: false,
        message:
          'This account uses Google Sign-In and does not have a local password set.',
      });
      return;
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      res
        .status(400)
        .json({ success: false, message: 'Current password is incorrect' });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const updateOnboarding = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { triggered, completed, dismissed, completedSteps, reset } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    const currentOnboarding = user.preferences?.onboarding || {
      triggered: undefined,
      completed: false,
      dismissed: false,
      completedSteps: [],
    };

    const nextOnboarding = reset
      ? {
          triggered: false,
          completed: false,
          dismissed: false,
          completedSteps: [] as string[],
          lastUpdatedAt: new Date(),
        }
      : {
          triggered:
            triggered !== undefined
              ? triggered
              : currentOnboarding.triggered ?? true,
          completed:
            completed !== undefined ? completed : Boolean(currentOnboarding.completed),
          dismissed:
            dismissed !== undefined ? dismissed : Boolean(currentOnboarding.dismissed),
          completedSteps:
            completedSteps !== undefined
              ? Array.from(new Set<string>(completedSteps))
              : Array.isArray(currentOnboarding.completedSteps)
                ? currentOnboarding.completedSteps
                : [],
          lastUpdatedAt: new Date(),
        };

    user.preferences = {
      theme: user.preferences?.theme || 'system',
      notifications: user.preferences?.notifications || {
        email: true,
        inApp: true,
        push: true,
      },
      onboarding: nextOnboarding,
    };
    user.markModified('preferences');
    await user.save();

    res.json({
      success: true,
      message: 'Onboarding progress updated',
      user: formatUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (
  req: Request,
  res: Response,
  _next: NextFunction
): Promise<void> => {
  clearAuthCookie(res, req);
  res.json({
    success: true,
    message: 'Logged out successfully',
  });
};
