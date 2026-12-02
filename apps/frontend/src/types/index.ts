export type UserRole =
  | 'PLATFORM_ADMIN'
  | 'ORG_ADMIN'
  | 'FACILITY_ADMIN'
  | 'SUPERVISOR'
  | 'STAFF'
  | 'DOCTOR'
  | 'NURSE';

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'INVITED';

export interface UserOnboardingPreferences {
  triggered?: boolean;
  completed?: boolean;
  dismissed?: boolean;
  completedSteps?: string[];
  lastUpdatedAt?: string;
}

export interface UserPreferences {
  theme?: 'light' | 'dark' | 'system';
  notifications?: {
    email?: boolean;
    inApp?: boolean;
    push?: boolean;
  };
  onboarding?: UserOnboardingPreferences;
}

export interface User {
  _id: string;
  email: string;
  name?: string;
  firstName: string;
  lastName: string;
  roles: UserRole[];
  status: UserStatus;
  phone?: string;
  avatar?: string;
  avatarUrl?: string;
  isEmailVerified?: boolean;
  department?: string;
  jobTitle?: string;
  preferences?: UserPreferences;
}

export interface Organization {
  _id: string;
  name: string;
  code: string;
  tier: 'FREE' | 'PRO' | 'ENTERPRISE';
  timezone?: string;
}

export interface Team {
  _id: string;
  orgId: string;
  name: string;
  code: string;
  description?: string;
  department?: string;
  tier: 'FREE' | 'PRO';
  maxMembers: number;
  activeMemberCount?: number;
  requireSupervisorApproval: boolean;
}

export type MembershipRole = 'ADMIN' | 'SUPERVISOR' | 'MEMBER';
export type MembershipStatus = 'ACTIVE' | 'PENDING' | 'INVITED' | 'REJECTED' | 'SUSPENDED';

export interface Membership {
  _id: string;
  userId: string;
  orgId: string;
  teamId: string | { _id: string; name: string; code?: string };
  teamName?: string;
  teamCode?: string;
  role: MembershipRole;
  roles?: string[];
  status: MembershipStatus;
  user?: Partial<User>;
}

export interface ShiftType {
  _id: string;
  teamId: string;
  name: string;
  shortCode: string;
  startTime: string; // "07:00"
  endTime: string;   // "15:30"
  durationMinutes: number;
  isOvernight: boolean;
  colorBg: string;   // hex or tailwind class
  colorText: string;
  description?: string;
}

export type AssignmentStatus = 'ASSIGNED' | 'COMPLETED' | 'CANCELLED' | 'ABSENT';

export interface Assignment {
  _id: string;
  rosterId: string;
  teamId: string;
  employeeId: string | { _id: string; name?: string; firstName?: string; lastName?: string; email?: string };
  shiftTypeId: string | ShiftType;
  date: string; // ISO date YYYY-MM-DD
  startAt?: string;
  endAt?: string;
  startTime?: string;
  endTime?: string;
  status: AssignmentStatus;
  notes?: string;
}

export type RosterStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface Roster {
  _id: string;
  teamId: string;
  startDate: string; // Monday YYYY-MM-DD
  endDate: string;   // Sunday YYYY-MM-DD
  status: RosterStatus;
  version: number;
  assignments: Assignment[];
}

export type SwapType = 'DIRECT' | 'BROADCAST';
export type SwapTradePreference = 'any' | 'morning_preferred' | 'relief_only';
export type SwapReasonCategory = 'Family' | 'Appointment' | 'Study' | 'Personal';
export type SwapStatus =
  | 'OPEN'
  | 'ACCEPTED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'DECLINED'
  | 'WITHDRAWN'
  | 'CANCELLED'
  | 'EXPIRED';

export interface SwapRequest {
  _id: string;
  teamId: string;
  requesterId: string | Partial<User>;
  targetUserId?: string | Partial<User>;
  targetEmployeeId?: string | Partial<User>;
  requesterAssignmentId: string | Partial<Assignment>;
  targetAssignmentId?: string | Partial<Assignment>;
  type: SwapType;
  tradePreference?: SwapTradePreference;
  reasonCategory?: string;
  status: SwapStatus;
  reason?: string;
  supervisorNote?: string;
  reviewedBy?: string | Partial<User>;
  reviewedAt?: string;
  reviewerNotes?: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CoverageAssignedStaff {
  assignmentId: string;
  employee: {
    _id: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    avatar?: string;
    roles?: string[];
  };
}

export interface CoverageSlot {
  shiftTypeId: string;
  shiftName: string;
  shortCode: string;
  startTime?: string;
  endTime?: string;
  isOvernight?: boolean;
  colorBg: string;
  colorText: string;
  assignedCount: number;
  assignedStaff?: CoverageAssignedStaff[];
}

export interface DayCoverage {
  date: string; // YYYY-MM-DD
  slots: CoverageSlot[];
}

export type LeaveType =
  | 'ANNUAL'
  | 'SICK'
  | 'CASUAL'
  | 'MATERNITY'
  | 'PATERNITY'
  | 'UNPAID'
  | 'OTHER';

export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface LeaveRequest {
  _id: string;
  organizationId: string;
  employeeId: string | Partial<User>;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  reviewedBy?: string | Partial<User>;
  reviewedAt?: string;
  reviewNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Availability {
  _id?: string;
  employeeId: string;
  unavailableDates: string[];
  preferredWorkingDays: number[];
  avoidWorkingDays: number[];
  preferredShiftTypeIds: string[] | Partial<ShiftType>[];
  avoidShiftTypeIds: string[] | Partial<ShiftType>[];
  maxHoursPerWeek?: number;
  notes?: string;
}

export type ConflictSeverity = 'ERROR' | 'WARNING' | 'INFO';

export type ConflictType =
  | 'DOUBLE_BOOKING'
  | 'INSUFFICIENT_REST'
  | 'CONSECUTIVE_NIGHTS'
  | 'CONSECUTIVE_DAYS'
  | 'ON_LEAVE'
  | 'AVOID_PREFERENCE';

export interface ShiftConflict {
  id: string;
  type: ConflictType;
  severity: ConflictSeverity;
  employeeId: string;
  employeeName?: string;
  date: string;
  shiftTypeId?: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export type NotificationType =
  | 'INVITATION'
  | 'ROSTER_PUBLISHED'
  | 'ROSTER_UPDATED'
  | 'ASSIGNMENT_CREATED'
  | 'SWAP_REQUESTED'
  | 'SWAP_ACCEPTED'
  | 'SWAP_APPROVED'
  | 'SWAP_REJECTED'
  | 'LEAVE_REQUESTED'
  | 'LEAVE_APPROVED'
  | 'LEAVE_REJECTED'
  | 'LEAVE_DECISION'
  | 'UPCOMING_SHIFT'
  | 'SYSTEM';

export interface AppNotification {
  _id: string;
  userId: string;
  organizationId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
  updatedAt: string;
}
