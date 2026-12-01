import type { FormattedUser } from '../../utils/format-user.js';

export interface GoogleUserProfile {
  email: string;
  name?: string | null;
  picture?: string | null;
  sub: string;
  emailVerified?: boolean;
}

export interface GoogleOnboardingOptions {
  teamCode?: string;
  organizationName?: string;
}

export interface GoogleAuthResult {
  user: FormattedUser;
  memberships: any[];
  token: string;
  isNewUser: boolean;
}
