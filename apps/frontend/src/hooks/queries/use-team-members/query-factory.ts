import type { TeamMemberFilter } from './types';

export const teamMemberKeys = {
  all: ['team-members'] as const,
  lists: () => [...teamMemberKeys.all, 'list'] as const,
  list: (filters: TeamMemberFilter) => [...teamMemberKeys.lists(), { filters }] as const,
};
