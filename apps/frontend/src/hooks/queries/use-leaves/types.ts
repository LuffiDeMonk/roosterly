import type { LeaveRequest, LeaveStatus } from '@/types';

export type LeaveStatusFilter = LeaveStatus | 'ALL';
export type LeaveViewMode = 'my' | 'all';

export interface LeaveFilter {
  teamId?: string;
  status?: LeaveStatusFilter;
  view?: LeaveViewMode;
}

export interface LeavesResponse {
  success: boolean;
  leaveRequests: LeaveRequest[];
}

export interface CreateLeavePayload {
  teamId: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface ReviewLeavePayload {
  id: string;
  status: 'APPROVED' | 'REJECTED';
  reviewNotes?: string;
}

export interface LeaveMutationResponse {
  success: boolean;
  message?: string;
  leaveRequest?: LeaveRequest;
}
