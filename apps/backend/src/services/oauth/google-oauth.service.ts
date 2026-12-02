import { User } from '../../models/User.js';
import { Membership } from '../../models/Membership.js';
import { generateToken } from '../../middleware/auth.js';
import { formatUser } from '../../utils/format-user.js';
import { applyPostRegistrationOnboarding } from '../auth/onboarding.service.js';
import type {
  GoogleAuthResult,
  GoogleOnboardingOptions,
  GoogleUserProfile,
} from './types.js';

export class OAuthServiceError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'OAuthServiceError';
    this.status = status;
  }
}

export class GoogleOauthService {
  private getCredentials(): { clientId: string; clientSecret: string } {
    return {
      clientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
      clientSecret: (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
    };
  }

  /**
   * Returns whether Google OAuth credentials are configured on the backend.
   */
  public isConfigured(): boolean {
    const { clientId, clientSecret } = this.getCredentials();
    return Boolean(clientId && clientSecret);
  }

  /**
   * Resolves the canonical redirect URI for Google OAuth callbacks.
   * Non-localhost domains strictly enforce https:// per Google OAuth 2.0 requirements.
   */
  public getRedirectUri(origin?: string): string {
    if (process.env.GOOGLE_REDIRECT_URI) {
      return process.env.GOOGLE_REDIRECT_URI.trim();
    }

    const appUrl =
      process.env.PUBLIC_APP_URL ||
      process.env.APP_URL ||
      origin ||
      'http://localhost:5173';

    let cleanOrigin = appUrl.trim().replace(/\/$/, '');
    const isLocalhost =
      cleanOrigin.includes('localhost') || cleanOrigin.includes('127.0.0.1');

    if (!isLocalhost && cleanOrigin.startsWith('http://')) {
      cleanOrigin = cleanOrigin.replace('http://', 'https://');
    }

    return `${cleanOrigin}/api/auth/google/callback`;
  }

  /**
   * Builds the Google OAuth 2.0 authorization URL.
   */
  public getGoogleAuthUrl(state: string, origin?: string): string {
    const { clientId } = this.getCredentials();
    const redirectUri = this.getRedirectUri(origin);

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'select_account',
      state,
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  /**
   * Exchanges a Google OAuth authorization code for a verified Google user profile.
   */
  public async exchangeCodeForGoogleUser(
    code: string,
    origin?: string
  ): Promise<GoogleUserProfile> {
    const { clientId, clientSecret } = this.getCredentials();
    const redirectUri = this.getRedirectUri(origin);

    if (!clientId || !clientSecret) {
      throw new OAuthServiceError(
        503,
        'Google OAuth credentials are not configured on the server. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.'
      );
    }

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });

      if (!tokenRes.ok) {
        const errorData = (await tokenRes.json().catch(() => ({}))) as {
          error_description?: string;
        };
        throw new OAuthServiceError(
          401,
          errorData.error_description ||
            'Failed to exchange authorization code with Google'
        );
      }

      const tokenData = (await tokenRes.json()) as { access_token?: string };
      if (!tokenData.access_token) {
        throw new OAuthServiceError(
          401,
          'Google did not return an access token'
        );
      }

      const userRes = await fetch(
        'https://www.googleapis.com/oauth2/v2/userinfo',
        {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        }
      );

      if (!userRes.ok) {
        throw new OAuthServiceError(
          401,
          'Failed to retrieve user profile from Google'
        );
      }

      const userData = (await userRes.json()) as {
        id?: string;
        sub?: string;
        email?: string;
        name?: string;
        picture?: string;
        verified_email?: boolean;
      };

      const sub = userData.id || userData.sub;
      if (!userData.email || !sub) {
        throw new OAuthServiceError(
          401,
          'Google account does not have a verified email and identifier'
        );
      }

      return {
        email: userData.email,
        name: userData.name || null,
        picture: userData.picture || null,
        sub,
        emailVerified: userData.verified_email !== false,
      };
    } catch (err: any) {
      if (err instanceof OAuthServiceError) throw err;
      throw new OAuthServiceError(
        502,
        `Google OAuth transmission error: ${err?.message || 'Unknown network error'}`
      );
    }
  }

  /**
   * Provisions a new Roosterly User or links an existing active account to Google OAuth.
   */
  public async provisionOrLinkGoogleUser(
    profile: GoogleUserProfile,
    onboarding?: GoogleOnboardingOptions
  ): Promise<GoogleAuthResult> {
    const normalizedEmail = profile.email.toLowerCase().trim();

    let user = await User.findOne({
      $or: [{ googleId: profile.sub }, { email: normalizedEmail }],
    });

    let isNewUser = false;

    if (user) {
      if (user.status === 'INACTIVE' || user.status === 'SUSPENDED') {
        throw new OAuthServiceError(
          403,
          'Account is currently inactive or suspended'
        );
      }

      let modified = false;
      if (!user.googleId) {
        user.googleId = profile.sub;
        modified = true;
      }
      if (!user.isEmailVerified && profile.emailVerified !== false) {
        user.isEmailVerified = true;
        modified = true;
      }
      if (user.status === 'INVITED' && profile.emailVerified !== false) {
        user.status = 'ACTIVE';
        modified = true;
      }
      if (!user.name && profile.name) {
        user.name = profile.name.trim();
        modified = true;
      }
      if (!user.avatar && profile.picture) {
        user.avatar = profile.picture;
        modified = true;
      }

      if (modified) {
        await user.save();
      }
    } else {
      const fallbackName = normalizedEmail.split('@')[0] || 'Staff User';
      user = await User.create({
        name: (profile.name || fallbackName).trim(),
        email: normalizedEmail,
        googleId: profile.sub,
        avatar: profile.picture || undefined,
        roles: ['STAFF'],
        status: 'ACTIVE',
        isEmailVerified: profile.emailVerified !== false,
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
      isNewUser = true;

      if (onboarding?.teamCode || onboarding?.organizationName) {
        await applyPostRegistrationOnboarding({
          user,
          teamCode: onboarding.teamCode,
          organizationName: onboarding.organizationName,
        });
      }
    }

    const memberships = await Membership.find({ userId: user._id })
      .populate('teamId', 'name code tier status department settings')
      .populate('organizationId', 'name code timezone tier');

    const token = generateToken(user);

    return {
      user: formatUser(user),
      memberships,
      token,
      isNewUser,
    };
  }
}

export const googleOauthService = new GoogleOauthService();
