import { queryOptions } from '@tanstack/react-query';
import api from '@/api/axios';
import { inChargeKeys } from './query-factory';
import type {
  InChargeCoverageResponse,
  InChargeData,
  InChargePendingActionsResponse,
} from './types';

export const inChargeQueries = {
  fetchInChargeOverviewQueryOptions: (teamId?: string, date?: string) => {
    return queryOptions({
      queryKey: inChargeKeys.coverage({ teamId, date }),
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<InChargeData> => {
        if (!teamId || !date) {
          throw new Error('teamId and date are required');
        }
        const [covRes, pendingRes] = await Promise.all([
          api.get<InChargeCoverageResponse>(
            `/api/incharge/coverage?teamId=${teamId}&date=${date}`,
            { signal }
          ),
          api.get<InChargePendingActionsResponse>(
            `/api/incharge/pending-actions?teamId=${teamId}`,
            { signal }
          ),
        ]);

        return {
          totalAssignedCount: covRes.data?.totalAssignedCount ?? 0,
          coverage: covRes.data?.coverage || [],
          pendingSwapsCount: pendingRes.data?.pendingSwapsCount || 0,
          pendingMembersCount: pendingRes.data?.pendingMembersCount || 0,
          pendingMembers: pendingRes.data?.pendingMembers || [],
          pendingSwaps: pendingRes.data?.pendingSwaps || [],
        };
      },
      enabled: !!teamId && !!date,
    });
  },
};
