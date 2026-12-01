import { queryOptions, mutationOptions } from '@tanstack/react-query';
import api from '@/api/axios';
import { formatLocalDateYMD } from '@/lib/roster-utils';
import type { SwapRequest } from '@/types';
import { swapKeys } from './query-factory';
import type {
  ClaimSwapPayload,
  CreateSwapPayload,
  EligibleShiftsResponse,
  ReviewSwapPayload,
  SwapDetailResponse,
  SwapMutationResponse,
  SwapsResponse,
} from './types';

export const swapQueries = {
  fetchSwapsListQueryOptions: (teamId?: string) => {
    return queryOptions({
      queryKey: swapKeys.list({ teamId }),
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<SwapRequest[]> => {
        if (!teamId) return [];
        const response = await api.get<SwapsResponse>(`/api/swaps?teamId=${teamId}`, { signal });
        return response.data?.swaps || [];
      },
      enabled: !!teamId,
    });
  },

  fetchSwapDetailQueryOptions: (swapId?: string) => {
    return queryOptions({
      queryKey: swapKeys.detail(swapId),
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<SwapRequest | null> => {
        if (!swapId) return null;
        const response = await api.get<SwapDetailResponse>(`/api/swaps/${swapId}`, { signal });
        return response.data?.swap || null;
      },
      enabled: !!swapId,
    });
  },

  fetchEligibleSwapShiftsQueryOptions: (teamId?: string) => {
    return queryOptions({
      queryKey: swapKeys.eligibleShifts(teamId),
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<EligibleShiftsResponse> => {
        if (!teamId) {
          return { myShifts: [], colleagueShifts: [], shifts: [], lookaheadDays: 28 };
        }
        const todayStr = formatLocalDateYMD(new Date());
        const response = await api.get<EligibleShiftsResponse>(
          `/api/swaps/eligible-shifts?teamId=${teamId}&days=28&today=${todayStr}`,
          { signal }
        );
        return {
          myShifts: response.data?.myShifts || [],
          colleagueShifts: response.data?.colleagueShifts || [],
          shifts: response.data?.shifts || [],
          lookaheadDays: response.data?.lookaheadDays ?? 28,
        };
      },
      enabled: !!teamId,
    });
  },

  claimSwapMutationOptions: () => {
    return mutationOptions({
      mutationFn: async (payload: ClaimSwapPayload) => {
        const swapId = typeof payload === 'string' ? payload : payload.swapId;
        const body =
          typeof payload === 'object' && payload.targetAssignmentId
            ? { targetAssignmentId: payload.targetAssignmentId }
            : {};
        const response = await api.post<SwapMutationResponse>(`/api/swaps/${swapId}/accept`, body);
        return response.data;
      },
    });
  },

  declineSwapMutationOptions: () => {
    return mutationOptions({
      mutationFn: async (swapId: string) => {
        const response = await api.post<SwapMutationResponse>(`/api/swaps/${swapId}/decline`, {});
        return response.data;
      },
    });
  },

  reviewSwapMutationOptions: () => {
    return mutationOptions({
      mutationFn: async ({ swapId, action, supervisorNote }: ReviewSwapPayload) => {
        const response = await api.post<SwapMutationResponse>(`/api/swaps/${swapId}/review`, {
          action,
          ...(supervisorNote !== undefined ? { supervisorNote } : {}),
        });
        return { data: response.data, action };
      },
    });
  },

  createSwapMutationOptions: () => {
    return mutationOptions({
      mutationFn: async (payload: CreateSwapPayload) => {
        const response = await api.post<SwapMutationResponse>('/api/swaps', payload);
        return response.data;
      },
    });
  },

  cancelSwapMutationOptions: () => {
    return mutationOptions({
      mutationFn: async (swapId: string) => {
        const response = await api.post<SwapMutationResponse>(`/api/swaps/${swapId}/cancel`);
        return response.data;
      },
    });
  },
};
