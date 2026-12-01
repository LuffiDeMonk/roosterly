import type { CoverageSlot, Membership, SwapRequest } from '@/types';

export interface InChargeFilter {
  teamId?: string;
  date?: string;
}

export interface InChargeCoverageResponse {
  date?: string;
  totalAssignedCount?: number;
  coverage?: CoverageSlot[];
}

export interface InChargePendingActionsResponse {
  pendingSwapsCount?: number;
  pendingMembersCount?: number;
  pendingMembers?: Membership[];
  pendingSwaps?: SwapRequest[];
}

export interface InChargeData {
  totalAssignedCount: number;
  coverage: CoverageSlot[];
  pendingSwapsCount: number;
  pendingMembersCount: number;
  pendingMembers?: Membership[];
  pendingSwaps?: SwapRequest[];
}
