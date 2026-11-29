import type { ShiftType } from '@/types';

export interface ShiftTypeFilter {
  teamId?: string;
}

export interface ShiftTypesResponse {
  shiftTypes?: ShiftType[];
}

export interface CreateShiftTypePayload {
  teamId?: string;
  name: string;
  shortCode: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  isOvernight?: boolean;
  colorBg?: string;
  colorText?: string;
  description?: string;
}

export interface CreateShiftTypeResponse {
  success?: boolean;
  message?: string;
  shiftType?: ShiftType;
}

export interface SeedDefaultShiftTypesResponse {
  success?: boolean;
  message?: string;
  shiftTypes?: ShiftType[];
}
