import type { LeaveFilter } from './types';

export const leaveKeys = {
  all: ['leaves'] as const,
  lists: () => [...leaveKeys.all, 'list'] as const,
  list: (filters: LeaveFilter) => [...leaveKeys.lists(), { filters }] as const,
};
