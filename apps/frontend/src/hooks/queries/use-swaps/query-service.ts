import { queryOptions, mutationOptions } from '@tanstack/react-query';
import api from '@/api/axios';
import type { SwapRequest } from '@/types';
import { swapKeys } from './query-factory';
import type {
  CreateSwapPayload,
  ReviewSwapPayload,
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

  claimSwapMutationOptions: () => {
    return mutationOptions({
      mutationFn: async (swapId: string) => {
        const response = await api.post<SwapMutationResponse>(`/api/swaps/${swapId}/accept`);
        return response.data;
      },
    });
  },

  reviewSwapMutationOptions: () => {
    return mutationOptions({
      mutationFn: async ({ swapId, action }: ReviewSwapPayload) => {
        const response = await api.post<SwapMutationResponse>(`/api/swaps/${swapId}/review`, {
          action,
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
