import { useQuery } from '@tanstack/react-query';
import { inChargeQueries } from './query-service';

export * from './query-factory';
export * from './query-service';
export type * from './types';

export function useInChargeQuery(teamId?: string, date?: string) {
  return useQuery(inChargeQueries.fetchInChargeOverviewQueryOptions(teamId, date));
}
