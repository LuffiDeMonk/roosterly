import type { Membership } from '@/types';

export interface TeamMemberFilter {
  teamId?: string;
}

export interface TeamMembersResponse {
  members?: Membership[];
}

export type MemberApprovalStatus = 'ACTIVE' | 'REJECTED';

export interface UpdateMemberStatusPayload {
  memberId: string;
  status: MemberApprovalStatus;
}

export interface UpdateMemberStatusResponse {
  success?: boolean;
  message?: string;
  membership?: Membership;
}

export interface UpdateMemberStatusResult {
  data: UpdateMemberStatusResponse;
  status: MemberApprovalStatus;
}
