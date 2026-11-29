import type { ShiftTypeFilter } from './types';

export const shiftTypeKeys = {
  all: ['shift-types'] as const,
  lists: () => [...shiftTypeKeys.all, 'list'] as const,
  list: (filters: ShiftTypeFilter) => [...shiftTypeKeys.lists(), { filters }] as const,
};
