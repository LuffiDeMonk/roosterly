import type { SwapRequest } from '@/types';

export interface SwapFilter {
  teamId?: string;
}

export type SwapReviewAction = 'APPROVE' | 'REJECT';

export interface ReviewSwapPayload {
  swapId: string;
  action: SwapReviewAction;
}

export interface CreateSwapPayload {
  teamId: string;
  type: 'DIRECT' | 'BROADCAST';
  requesterAssignmentId: string;
  targetUserId?: string;
  targetAssignmentId?: string;
  reason?: string;
  expiresAt?: string;
}

export interface SwapsResponse {
  swaps?: SwapRequest[];
}

export interface SwapMutationResponse {
  success?: boolean;
  message?: string;
  swap?: SwapRequest;
}
