import { queryOptions, mutationOptions } from '@tanstack/react-query';
import api from '@/api/axios';
import type { LeaveRequest } from '@/types';
import { leaveKeys } from './query-factory';
import type {
  CreateLeavePayload,
  LeaveFilter,
  LeaveMutationResponse,
  LeavesResponse,
  ReviewLeavePayload,
} from './types';

export const leaveQueries = {
  fetchLeavesListQueryOptions: (filters: LeaveFilter) => {
    return queryOptions({
      queryKey: leaveKeys.list(filters),
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<LeaveRequest[]> => {
        const params = new URLSearchParams();
        if (filters.teamId) params.append('teamId', filters.teamId);
        if (filters.status && filters.status !== 'ALL') params.append('status', filters.status);
        if (filters.view) params.append('view', filters.view);

        const response = await api.get<LeavesResponse>(`/api/leaves?${params.toString()}`, {
          signal,
        });
        return response.data?.leaveRequests || [];
      },
      enabled: true,
    });
  },

  createLeaveMutationOptions: (teamId?: string) => {
    return mutationOptions({
      mutationFn: async (payload: CreateLeavePayload) => {
        const response = await api.post<LeaveMutationResponse>('/api/leaves', {
          ...payload,
          teamId: payload.teamId || teamId,
        });
        return response.data;
      },
    });
  },

  reviewLeaveMutationOptions: () => {
    return mutationOptions({
      mutationFn: async ({ id, status, reviewNotes }: ReviewLeavePayload) => {
        const response = await api.patch<LeaveMutationResponse>(`/api/leaves/${id}/review`, {
          status,
          reviewNotes,
        });
        return response.data;
      },
    });
  },

  cancelLeaveMutationOptions: () => {
    return mutationOptions({
      mutationFn: async (id: string) => {
        const response = await api.post<LeaveMutationResponse>(`/api/leaves/${id}/cancel`);
        return response.data;
      },
    });
  },
};
