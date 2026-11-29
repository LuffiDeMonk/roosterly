import type { InChargeFilter } from './types';

export const inChargeKeys = {
  all: ['incharge'] as const,
  teams: () => [...inChargeKeys.all, 'team'] as const,
  team: (teamId?: string) => [...inChargeKeys.teams(), teamId] as const,
  coverage: (filters: InChargeFilter) =>
    [...inChargeKeys.team(filters.teamId), 'coverage', { date: filters.date }] as const,
};
