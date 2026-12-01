export interface FormattedUser {
  _id: any;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  roles: string[];
  status: string;
  avatar?: string;
  phone?: string;
  isEmailVerified: boolean;
  preferences: any;
}

/**
 * Formats a Mongoose User document into the canonical API user payload.
 */
export function formatUser(user: any): FormattedUser {
  const fullName = user.name || '';
  const parts = fullName.split(' ');
  const firstName = parts[0] || '';
  const lastName = parts.slice(1).join(' ') || '';

  return {
    _id: user._id,
    name: fullName,
    firstName,
    lastName,
    email: user.email,
    roles: user.roles,
    status: user.status,
    avatar: user.avatar,
    phone: user.phone,
    isEmailVerified: Boolean(user.isEmailVerified),
    preferences: user.preferences,
  };
}
