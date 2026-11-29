import type { SwapFilter } from './types';

export const swapKeys = {
  all: ['swaps'] as const,
  lists: () => [...swapKeys.all, 'list'] as const,
  list: (filters: SwapFilter) => [...swapKeys.lists(), { filters }] as const,
};
