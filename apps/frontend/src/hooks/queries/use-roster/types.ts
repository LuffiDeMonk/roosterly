import type { Assignment, LeaveRequest, ShiftConflict, ShiftType } from '@/types';

export interface RosterFilter {
  teamId?: string;
  date?: string;
}

export interface RosterSummary {
  _id: string;
  teamId: string;
  startDate: string;
  endDate: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  version: number;
}

export interface RosterMatrixDayLeave {
  _id: string;
  leaveType: string;
  reason?: string;
  startDate: string;
  endDate: string;
}

export interface RosterMatrixDay {
  date: string;
  assignment: Assignment | null;
  leave: RosterMatrixDayLeave | null;
}

export interface RosterMatrixMember {
  _id: string;
  userId: string | { _id: string };
  name?: string;
  email?: string;
  avatar?: string;
  roles?: string[];
  teamRole?: string;
}

export interface RosterMatrixRow {
  member: RosterMatrixMember;
  days: RosterMatrixDay[];
}

export interface RosterWeekData {
  success: boolean;
  roster: RosterSummary | null;
  shiftTypes: ShiftType[];
  members?: Record<string, unknown>[];
  matrix?: RosterMatrixRow[];
  assignments?: Assignment[];
  leaves?: LeaveRequest[];
  conflicts?: ShiftConflict[];
}

export type PublishRosterPayload =
  | string
  | {
      rosterId: string;
      overrideConflicts?: boolean;
    };

export interface SetAssignmentPayload {
  teamId: string;
  rosterId?: string;
  employeeId: string;
  shiftTypeId: string;
  date: string;
  notes?: string;
}

export interface RosterMutationResponse {
  success?: boolean;
  message?: string;
  roster?: RosterSummary;
  assignment?: Assignment;
  conflicts?: ShiftConflict[];
}
