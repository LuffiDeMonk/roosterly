import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/shared';
import { getApiErrorMessage, toSafeErrorMessage } from '@/lib/utils';
import { availabilityKeys } from './query-factory';
import { availabilityQueries } from './query-service';

export * from './query-factory';
export * from './query-service';
export type * from './types';

export function useAvailabilityQuery(employeeId?: string) {
  return useQuery(availabilityQueries.fetchAvailabilityQueryOptions(employeeId));
}

export function useUpdateAvailabilityMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    ...availabilityQueries.updateAvailabilityMutationOptions(),
    onSuccess: (data) => {
      if (data?.success) {
        toast.success('Availability and working shift preferences saved.');
        queryClient.invalidateQueries({ queryKey: availabilityKeys.all });
      } else {
        toast.error(toSafeErrorMessage(data, 'Failed to update availability'));
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Error updating availability'));
    },
  });
}

export function useTeamAvailabilityQuery(teamId?: string) {
  return useQuery(availabilityQueries.fetchTeamAvailabilityQueryOptions(teamId));
}
