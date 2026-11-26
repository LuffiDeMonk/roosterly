import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/api/axios';
import type { ShiftType } from '@/types';
import { toast } from '@/components/shared';

export interface CreateShiftTypePayload {
  teamId?: string;
  name: string;
  shortCode: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  isOvernight?: boolean;
  colorBg?: string;
  colorText?: string;
  description?: string;
}

export function useShiftTypesQuery(teamId?: string) {
  return useQuery<ShiftType[]>({
    queryKey: ['shift-types', teamId],
    queryFn: async () => {
      if (!teamId) return [];
      const res = await api.get(`/api/shift-types?teamId=${teamId}`);
      return res.data?.shiftTypes || [];
    },
    enabled: !!teamId,
  });
}

export function useCreateShiftTypeMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateShiftTypePayload) => {
      const res = await api.post('/api/shift-types', {
        ...payload,
        teamId: teamId || payload.teamId,
      });
      return res.data;
    },
    onSuccess: (data) => {
      if (data?.success || data?.shiftType) {
        toast.success(`Shift template "${data.shiftType?.name || 'New Shift'}" created!`);
        queryClient.invalidateQueries({ queryKey: ['shift-types', teamId] });
        queryClient.invalidateQueries({ queryKey: ['roster', teamId] });
        queryClient.invalidateQueries({ queryKey: ['incharge', teamId] });
      } else {
        toast.error(data?.message || 'Failed to create shift template');
      }
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || err.response?.data?.message || err.message || 'Error creating shift template');
    },
  });
}

export function useSeedDefaultShiftTypesMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await api.post('/api/shift-types/seed-defaults', { teamId });
      return res.data;
    },
    onSuccess: (data) => {
      if (data?.success) {
        toast.success('Standard clinical shifts (Morning, Evening, Night) loaded!');
        queryClient.invalidateQueries({ queryKey: ['shift-types', teamId] });
        queryClient.invalidateQueries({ queryKey: ['roster', teamId] });
        queryClient.invalidateQueries({ queryKey: ['incharge', teamId] });
      } else {
        toast.error(data?.message || 'Failed to load shift templates');
      }
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || err.response?.data?.message || err.message || 'Error loading default shifts');
    },
  });
}
