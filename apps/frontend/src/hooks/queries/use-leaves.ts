import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/api/axios';
import type { LeaveRequest, LeaveStatus } from '@/types';
import { toast } from '@/components/shared';

export interface LeavesResponse {
  success: boolean;
  leaveRequests: LeaveRequest[];
}

export function useLeavesQuery(teamId?: string, status?: LeaveStatus | 'ALL', view?: 'my' | 'all') {
  return useQuery<LeaveRequest[]>({
    queryKey: ['leaves', teamId, status, view],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (teamId) params.append('teamId', teamId);
      if (status && status !== 'ALL') params.append('status', status);
      if (view) params.append('view', view);

      const res = await api.get(`/api/leaves?${params.toString()}`);
      return res.data?.leaveRequests || [];
    },
    enabled: true,
  });
}

export function useCreateLeaveMutation(_teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      teamId: string;
      leaveType: string;
      startDate: string;
      endDate: string;
      reason: string;
    }) => {
      const res = await api.post('/api/leaves', payload);
      return res.data;
    },
    onSuccess: (data) => {
      if (data?.success) {
        toast.success('Leave request submitted to unit supervisors for review.');
        queryClient.invalidateQueries({ queryKey: ['leaves'] });
      } else {
        toast.error(data?.message || 'Failed to submit leave request');
      }
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || err.message || 'Error submitting leave request');
    },
  });
}

export function useReviewLeaveMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      status,
      reviewNotes,
    }: {
      id: string;
      status: 'APPROVED' | 'REJECTED';
      reviewNotes?: string;
    }) => {
      const res = await api.patch(`/api/leaves/${id}/review`, { status, reviewNotes });
      return res.data;
    },
    onSuccess: (data, variables) => {
      if (data?.success) {
        toast.success(`Leave request ${variables.status.toLowerCase()} successfully.`);
        queryClient.invalidateQueries({ queryKey: ['leaves'] });
        queryClient.invalidateQueries({ queryKey: ['roster'] });
        queryClient.invalidateQueries({ queryKey: ['incharge'] });
      } else {
        toast.error(data?.message || 'Failed to review leave request');
      }
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || err.message || 'Error reviewing leave request');
    },
  });
}

export function useCancelLeaveMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.post(`/api/leaves/${id}/cancel`);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Leave request cancelled');
      queryClient.invalidateQueries({ queryKey: ['leaves'] });
      queryClient.invalidateQueries({ queryKey: ['roster'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || err.message || 'Error cancelling leave request');
    },
  });
}
