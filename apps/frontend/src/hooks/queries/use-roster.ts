import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/api/axios';
import type { ShiftType, Assignment, ShiftConflict } from '@/types';
import { toast } from '@/components/shared';

export interface RosterWeekData {
  success: boolean;
  roster: {
    _id: string;
    teamId: string;
    startDate: string;
    endDate: string;
    status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    version: number;
  } | null;
  shiftTypes: ShiftType[];
  members: any[];
  matrix?: any[];
  assignments: Assignment[];
  leaves?: any[];
  conflicts?: ShiftConflict[];
}

export function useRosterQuery(teamId?: string, date?: string) {
  return useQuery<RosterWeekData>({
    queryKey: ['roster', teamId, date],
    queryFn: async () => {
      if (!teamId || !date) {
        throw new Error('teamId and date are required');
      }
      const res = await api.get(`/api/rosters/week?teamId=${teamId}&date=${date}`);
      return res.data;
    },
    enabled: !!teamId && !!date,
  });
}

export function usePublishRosterMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: string | { rosterId: string; overrideConflicts?: boolean }) => {
      const rosterId = typeof payload === 'string' ? payload : payload.rosterId;
      const body = typeof payload === 'object' && payload.overrideConflicts ? { overrideConflicts: true } : {};
      const res = await api.post(`/api/rosters/${rosterId}/publish`, body);
      return res.data;
    },
    onSuccess: (data) => {
      if (data?.success) {
        toast.success('Roster published! Shift notifications dispatched to ward staff.');
        queryClient.invalidateQueries({ queryKey: ['roster', teamId] });
        queryClient.invalidateQueries({ queryKey: ['incharge', teamId] });
      } else {
        toast.error(data?.message || 'Failed to publish roster');
      }
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || err.response?.data?.message || err.message || 'Error publishing roster');
    },
  });
}

export interface SetAssignmentPayload {
  teamId: string;
  rosterId?: string;
  employeeId: string;
  shiftTypeId: string;
  date: string;
  notes?: string;
}

export function useSetAssignmentMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SetAssignmentPayload) => {
      const res = await api.post('/api/rosters/assignments', payload);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Shift assignment updated');
      queryClient.invalidateQueries({ queryKey: ['roster', teamId] });
      queryClient.invalidateQueries({ queryKey: ['incharge', teamId] });
    },
    onError: (err: any) => {
      toast.error(
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        'Failed to update assignment'
      );
    },
  });
}

export function useRemoveAssignmentMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      const res = await api.delete(`/api/rosters/assignments/${assignmentId}${teamId ? `?teamId=${teamId}` : ''}`);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Shift assignment removed');
      queryClient.invalidateQueries({ queryKey: ['roster', teamId] });
      queryClient.invalidateQueries({ queryKey: ['incharge', teamId] });
    },
    onError: (err: any) => {
      toast.error(
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        'Failed to remove assignment'
      );
    },
  });
}
