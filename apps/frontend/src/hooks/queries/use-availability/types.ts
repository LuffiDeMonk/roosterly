import type { Availability } from '@/types';

export interface AvailabilityFilter {
  employeeId?: string;
}

export interface AvailabilityResponse {
  success?: boolean;
  availability: Availability;
}

export interface UpdateAvailabilityPayload {
  teamId?: string;
  unavailableDates: string[];
  preferredWorkingDays: number[];
  avoidWorkingDays: number[];
  preferredShiftTypeIds: string[];
  avoidShiftTypeIds: string[];
  maxHoursPerWeek?: number;
  notes?: string;
}

export interface UpdateAvailabilityResponse {
  success: boolean;
  message?: string;
  availability: Availability;
}

export interface TeamAvailabilityMember {
  _id: string;
  userId: string;
  name?: string;
  email?: string;
  avatar?: string;
  teamRole: string;
}

export interface TeamAvailabilityEntry {
  member: TeamAvailabilityMember;
  availability: Availability;
}

export interface TeamAvailabilityResponse {
  success?: boolean;
  teamAvailability: TeamAvailabilityEntry[];
}
