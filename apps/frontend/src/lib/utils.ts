import axios from "axios";
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function extractStringMessage(value: unknown, depth = 0): string | undefined {
  if (depth > 4 || value == null) return undefined;

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed || undefined;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const nested = extractStringMessage(item, depth + 1);
      if (nested) return nested;
    }
    return undefined;
  }

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    return (
      extractStringMessage(record.message, depth + 1) ||
      extractStringMessage(record.error, depth + 1) ||
      extractStringMessage(record.details, depth + 1)
    );
  }

  return undefined;
}

/** Ensures an API response message or error payload always resolves to a safe display string. */
export function toSafeErrorMessage(value: unknown, fallback: string): string {
  return extractStringMessage(value) || fallback;
}

/** Extracts a user-facing error message from an Axios or standard Error as a guaranteed string. */
export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    return (
      extractStringMessage(err.response?.data) ||
      extractStringMessage(err.message) ||
      fallback
    );
  }
  return extractStringMessage(err) || fallback;
}
