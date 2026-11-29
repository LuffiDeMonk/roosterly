import { queryOptions, mutationOptions } from '@tanstack/react-query';
import api from '@/api/axios';
import type { Availability } from '@/types';
import { availabilityKeys } from './query-factory';
import type {
  AvailabilityResponse,
  TeamAvailabilityEntry,
  TeamAvailabilityResponse,
  UpdateAvailabilityPayload,
  UpdateAvailabilityResponse,
} from './types';

export const availabilityQueries = {
  fetchAvailabilityQueryOptions: (employeeId?: string) => {
    return queryOptions({
      queryKey: availabilityKeys.detail({ employeeId }),
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<Availability> => {
        const url = employeeId
          ? `/api/availability?employeeId=${employeeId}`
          : '/api/availability';
        const response = await api.get<AvailabilityResponse>(url, { signal });
        return response.data?.availability;
      },
    });
  },

  fetchTeamAvailabilityQueryOptions: (teamId?: string) => {
    return queryOptions({
      queryKey: availabilityKeys.teamList(teamId),
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<TeamAvailabilityEntry[]> => {
        if (!teamId) return [];
        const response = await api.get<TeamAvailabilityResponse>(
          `/api/availability/team?teamId=${teamId}`,
          { signal }
        );
        return response.data?.teamAvailability || [];
      },
      enabled: !!teamId,
    });
  },

  updateAvailabilityMutationOptions: () => {
    return mutationOptions({
      mutationFn: async (payload: UpdateAvailabilityPayload) => {
        const response = await api.put<UpdateAvailabilityResponse>('/api/availability', payload);
        return response.data;
      },
    });
  },
};
