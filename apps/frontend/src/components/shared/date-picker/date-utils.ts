/**
 * Format a Date object or date string into a formatted string.
 * Supported format tokens:
 * - YYYY: 4-digit year (e.g. 2026)
 * - YY: 2-digit year (e.g. 26)
 * - MMMM: Full month name (e.g. November)
 * - MMM: Short month name (e.g. Nov)
 * - MM: 2-digit month (01-12)
 * - M: Month (1-12)
 * - DD: 2-digit day (01-31)
 * - D: Day (1-31)
 */
export function formatDate(
  date: Date | string,
  formatStr: string = "YYYY-MM-DD"
): string {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return "";

  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const day = d.getDate();

  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const monthShort = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const YYYY = String(year);
  const YY = String(year).slice(-2);
  const MM = String(month).padStart(2, "0");
  const M = String(month);
  const MMMM = monthNames[d.getMonth()];
  const MMM = monthShort[d.getMonth()];
  const DD = String(day).padStart(2, "0");
  const D = String(day);

  let result = formatStr;
  result = result.replace(/YYYY/g, YYYY);
  result = result.replace(/YY/g, YY);
  result = result.replace(/MMMM/g, MMMM);
  result = result.replace(/MMM/g, MMM);
  result = result.replace(/MM/g, MM);
  result = result.replace(/\bM\b/g, M);
  result = result.replace(/DD/g, DD);
  result = result.replace(/\bD\b/g, D);

  return result;
}

export function parseDate(value?: Date | string | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value === "string") {
    const parts = value.split("-");
    if (parts.length === 3) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
        return new Date(y, m, d);
      }
    }
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}
