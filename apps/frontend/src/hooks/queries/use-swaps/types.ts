import type { Assignment, SwapRequest, SwapTradePreference } from '@/types';

export interface SwapFilter {
  teamId?: string;
}

export type SwapReviewAction = 'APPROVE' | 'REJECT';

export interface ReviewSwapPayload {
  swapId: string;
  action: SwapReviewAction;
  supervisorNote?: string;
}

export type ClaimSwapPayload =
  | string
  | {
      swapId: string;
      targetAssignmentId?: string | null;
    };

export interface CreateSwapPayload {
  teamId: string;
  type: 'DIRECT' | 'BROADCAST';
  requesterAssignmentId: string;
  targetUserId?: string;
  targetAssignmentId?: string;
  tradePreference?: SwapTradePreference;
  reasonCategory?: string;
  reason?: string;
  expiresAt?: string;
}

export interface EligibleShiftsResponse {
  myShifts: Assignment[];
  colleagueShifts: Assignment[];
  shifts: Assignment[];
  lookaheadDays: number;
}

export interface SwapsResponse {
  swaps?: SwapRequest[];
}

export interface SwapDetailResponse {
  swap?: SwapRequest;
}

export interface SwapMutationResponse {
  success?: boolean;
  message?: string;
  swap?: SwapRequest;
}
