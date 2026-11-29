import type { AvailabilityFilter } from './types';

export const availabilityKeys = {
  all: ['availability'] as const,
  details: () => [...availabilityKeys.all, 'detail'] as const,
  detail: (filters: AvailabilityFilter) => [...availabilityKeys.details(), { filters }] as const,
  teamLists: () => [...availabilityKeys.all, 'team'] as const,
  teamList: (teamId?: string) => [...availabilityKeys.teamLists(), { teamId }] as const,
};
