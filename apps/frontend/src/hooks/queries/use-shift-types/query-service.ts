import { queryOptions, mutationOptions } from '@tanstack/react-query';
import api from '@/api/axios';
import type { ShiftType } from '@/types';
import { shiftTypeKeys } from './query-factory';
import type {
  CreateShiftTypePayload,
  CreateShiftTypeResponse,
  SeedDefaultShiftTypesResponse,
  ShiftTypesResponse,
} from './types';

export const shiftTypeQueries = {
  fetchShiftTypesListQueryOptions: (teamId?: string) => {
    return queryOptions({
      queryKey: shiftTypeKeys.list({ teamId }),
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<ShiftType[]> => {
        if (!teamId) return [];
        const response = await api.get<ShiftTypesResponse>(`/api/shift-types?teamId=${teamId}`, {
          signal,
        });
        return response.data?.shiftTypes || [];
      },
      enabled: !!teamId,
    });
  },

  createShiftTypeMutationOptions: (teamId?: string) => {
    return mutationOptions({
      mutationFn: async (payload: CreateShiftTypePayload) => {
        const response = await api.post<CreateShiftTypeResponse>('/api/shift-types', {
          ...payload,
          teamId: teamId || payload.teamId,
        });
        return response.data;
      },
    });
  },

  seedDefaultShiftTypesMutationOptions: (teamId?: string) => {
    return mutationOptions({
      mutationFn: async () => {
        const response = await api.post<SeedDefaultShiftTypesResponse>(
          '/api/shift-types/seed-defaults',
          { teamId }
        );
        return response.data;
      },
    });
  },
};
