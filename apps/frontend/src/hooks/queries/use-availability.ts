import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/api/axios';
import type { Availability } from '@/types';
import { toast } from '@/components/shared';

export function useAvailabilityQuery(employeeId?: string) {
  return useQuery<Availability>({
    queryKey: ['availability', employeeId],
    queryFn: async () => {
      const url = employeeId ? `/api/availability?employeeId=${employeeId}` : '/api/availability';
      const res = await api.get(url);
      return res.data?.availability;
    },
  });
}

export function useUpdateAvailabilityMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      teamId?: string;
      unavailableDates: string[];
      preferredWorkingDays: number[];
      avoidWorkingDays: number[];
      preferredShiftTypeIds: string[];
      avoidShiftTypeIds: string[];
      maxHoursPerWeek?: number;
      notes?: string;
    }) => {
      const res = await api.put('/api/availability', payload);
      return res.data;
    },
    onSuccess: (data) => {
      if (data?.success) {
        toast.success('Availability and working shift preferences saved.');
        queryClient.invalidateQueries({ queryKey: ['availability'] });
      } else {
        toast.error(data?.message || 'Failed to update availability');
      }
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || err.message || 'Error updating availability');
    },
  });
}

export function useTeamAvailabilityQuery(teamId?: string) {
  return useQuery<any[]>({
    queryKey: ['team-availability', teamId],
    queryFn: async () => {
      if (!teamId) return [];
      const res = await api.get(`/api/availability/team?teamId=${teamId}`);
      return res.data?.teamAvailability || [];
    },
    enabled: !!teamId,
  });
}
