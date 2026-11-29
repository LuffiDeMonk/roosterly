import type { RosterFilter } from './types';

export const rosterKeys = {
  all: ['roster'] as const,
  teams: () => [...rosterKeys.all, 'team'] as const,
  team: (teamId?: string) => [...rosterKeys.teams(), teamId] as const,
  weeks: (teamId?: string) => [...rosterKeys.team(teamId), 'week'] as const,
  week: (filters: RosterFilter) =>
    [...rosterKeys.weeks(filters.teamId), { date: filters.date }] as const,
};
