import type { SwapFilter } from './types';

export const swapKeys = {
  all: ['swaps'] as const,
  lists: () => [...swapKeys.all, 'list'] as const,
  list: (filters: SwapFilter) => [...swapKeys.lists(), { filters }] as const,
  details: () => [...swapKeys.all, 'detail'] as const,
  detail: (swapId?: string) => [...swapKeys.details(), swapId] as const,
  eligibleShifts: (teamId?: string) => [...swapKeys.all, 'eligible-shifts', teamId] as const,
};
