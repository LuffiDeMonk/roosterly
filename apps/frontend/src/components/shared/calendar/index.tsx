import { useState, useMemo, useEffect, forwardRef } from "react";
import { Popover } from "@base-ui/react/popover";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, type SelectOption } from "../select";
import { FIELD_SIZE_CLASSES, type FieldSize } from "../field-size";

export interface CalendarProps {
  value?: string | null; // ISO 'YYYY-MM-DD'
  onChange?: (value: string) => void;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  size?: FieldSize;
  min?: string; // ISO 'YYYY-MM-DD'
  max?: string; // ISO 'YYYY-MM-DD'
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  mode?: "input" | "inline";
  clearable?: boolean;
  error?: string;
}

const MONTH_NAMES = [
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

const WEEKDAY_SHORT = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function formatLocalYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseYMD(dateStr?: string | null): Date | null {
  if (!dateStr || typeof dateStr !== "string") return null;
  const parts = dateStr.split("-");
  if (parts.length !== 3) return null;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  return new Date(y, m, d);
}

function formatDisplayDate(dateStr?: string | null): string {
  const d = parseYMD(dateStr);
  if (!d) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

interface CalendarGridProps {
  currentDate: Date | null;
  onSelectDate: (dateStr: string) => void;
  min?: string;
  max?: string;
  className?: string;
}

function CalendarGrid({
  currentDate,
  onSelectDate,
  min,
  max,
  className,
}: CalendarGridProps) {
  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => formatLocalYMD(today), [today]);

  const [viewDate, setViewDate] = useState<Date>(() => {
    return currentDate || new Date();
  });

  useEffect(() => {
    if (currentDate) {
      setViewDate(currentDate);
    }
  }, [currentDate]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const prevMonth = () => {
    setViewDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setViewDate(new Date(year, month + 1, 1));
  };

  const jumpToToday = () => {
    setViewDate(new Date());
    onSelectDate(todayStr);
  };

  // Generate 35-42 calendar cells
  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    // Monday start: 0 = Mon, 6 = Sun
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = lastDay.getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells: Array<{
      dateStr: string;
      dayNum: number;
      isCurrentMonth: boolean;
      isDisabled: boolean;
    }> = [];

    // Previous month padding
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevD = new Date(year, month - 1, d);
      const str = formatLocalYMD(prevD);
      const disabled = Boolean((min && str < min) || (max && str > max));
      cells.push({
        dateStr: str,
        dayNum: d,
        isCurrentMonth: false,
        isDisabled: disabled,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const currD = new Date(year, month, d);
      const str = formatLocalYMD(currD);
      const disabled = Boolean((min && str < min) || (max && str > max));
      cells.push({
        dateStr: str,
        dayNum: d,
        isCurrentMonth: true,
        isDisabled: disabled,
      });
    }

    // Next month padding to complete week rows
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const nextD = new Date(year, month + 1, d);
      const str = formatLocalYMD(nextD);
      const disabled = Boolean((min && str < min) || (max && str > max));
      cells.push({
        dateStr: str,
        dayNum: d,
        isCurrentMonth: false,
        isDisabled: disabled,
      });
    }

    return cells;
  }, [year, month, min, max]);

  const selectedStr = currentDate ? formatLocalYMD(currentDate) : null;

  const monthOptions: SelectOption[] = useMemo(() => {
    return MONTH_NAMES.map((name, index) => ({
      label: name,
      value: String(index),
    }));
  }, []);

  const yearOptions: SelectOption[] = useMemo(() => {
    const list: SelectOption[] = [];
    const currYear = new Date().getFullYear();
    for (let y = currYear - 50; y <= currYear + 30; y++) {
      list.push({ label: String(y), value: String(y) });
    }
    return list;
  }, []);

  const handleYearSelect = (val: string | null) => {
    if (val !== null && val !== undefined && val !== "") {
      const newYear = parseInt(val, 10);
      if (!isNaN(newYear)) {
        setViewDate(new Date(newYear, month, 1));
      }
    }
  };

  const handleMonthSelect = (val: string | null) => {
    if (val !== null && val !== undefined && val !== "") {
      const newMonth = parseInt(val, 10);
      if (!isNaN(newMonth)) {
        setViewDate(new Date(year, newMonth, 1));
      }
    }
  };

  return (
    <div className={cn("w-[304px] select-none p-1", className)}>
      {/* Month / Year header & Navigation */}
      <div className="flex items-center justify-between pb-2 mb-1 border-b border-border/50">
        <button
          type="button"
          onClick={prevMonth}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer shrink-0"
          aria-label="Previous Month"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5 flex-1 justify-center min-w-0">
          <div className="w-[108px] shrink-0">
            <Select
              mode="single"
              options={monthOptions}
              value={String(month)}
              onValueChange={handleMonthSelect}
              placeholder="Month"
              listMaxHeight="max-h-52"
              className="h-7 min-h-7 px-2 py-0 text-xs font-semibold rounded-lg bg-secondary/40 border-border/40 hover:bg-muted"
            />
          </div>

          <div className="w-[78px] shrink-0">
            <Select
              mode="single"
              options={yearOptions}
              value={String(year)}
              onValueChange={handleYearSelect}
              placeholder="Year"
              listMaxHeight="max-h-52"
              className="h-7 min-h-7 px-2 py-0 text-xs font-semibold font-mono rounded-lg bg-secondary/40 border-border/40 hover:bg-muted"
            />
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={jumpToToday}
            title="Go to Today"
            className="flex h-7 px-1.5 items-center justify-center rounded-lg text-[10px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={nextMonth}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            aria-label="Next Month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Weekday labels */}
      <div className="grid grid-cols-7 gap-1 text-center mb-1">
        {WEEKDAY_SHORT.map((day) => (
          <div
            key={day}
            className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70 py-1"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-1">
        {calendarCells.map((cell) => {
          const isSelected = cell.dateStr === selectedStr;
          const isToday = cell.dateStr === todayStr;

          return (
            <button
              key={cell.dateStr}
              type="button"
              disabled={cell.isDisabled}
              onClick={() => onSelectDate(cell.dateStr)}
              className={cn(
                "flex h-7 w-full items-center justify-center rounded-lg text-xs transition-all cursor-pointer",
                isSelected
                  ? "bg-primary text-primary-foreground font-bold shadow-xs scale-105"
                  : isToday
                  ? "border border-primary/50 font-bold text-primary hover:bg-primary/10"
                  : cell.isCurrentMonth
                  ? "text-foreground hover:bg-muted font-normal"
                  : "text-muted-foreground/40 hover:bg-muted/50",
                cell.isDisabled &&
                  "opacity-25 pointer-events-none cursor-not-allowed hover:bg-transparent"
              )}
            >
              {cell.dayNum}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const Calendar = forwardRef<HTMLDivElement, CalendarProps>(
  (
    {
      value,
      onChange,
      onValueChange,
      placeholder = "Select date...",
      min,
      max,
      disabled = false,
      className,
      triggerClassName,
      mode = "input",
      size = "default",
      clearable = false,
      error,
    },
    ref
  ) => {
    const [open, setOpen] = useState(false);

    const parsedDate = useMemo(() => parseYMD(value), [value]);

    const handleSelectDate = (dateStr: string) => {
      onChange?.(dateStr);
      onValueChange?.(dateStr);
      if (mode === "input") {
        setOpen(false);
      }
    };

    const handleClear = (e: React.MouseEvent) => {
      e.stopPropagation();
      onChange?.("");
      onValueChange?.("");
    };

    if (mode === "inline") {
      return (
        <div
          ref={ref}
          className={cn(
            "rounded-2xl border border-border bg-card p-3 shadow-xs",
            className
          )}
        >
          <CalendarGrid
            currentDate={parsedDate}
            onSelectDate={handleSelectDate}
            min={min}
            max={max}
          />
        </div>
      );
    }

    const displayLabel = value ? formatDisplayDate(value) : "";
    const sizeClasses = FIELD_SIZE_CLASSES[size] || FIELD_SIZE_CLASSES.default;

    return (
      <div ref={ref} className={cn("relative w-full", className)}>
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger
            disabled={disabled}
            data-slot="calendar-trigger"
            className={cn(
              "flex w-full items-center justify-between border border-input bg-card font-medium text-foreground transition-all hover:bg-muted/40 focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:pointer-events-none disabled:opacity-50 cursor-pointer shadow-2xs",
              sizeClasses,
              error && "border-destructive focus-visible:ring-destructive/20",
              triggerClassName
            )}
          >
            <div className="flex items-center gap-2 truncate">
              <CalendarDays
                className={cn(
                  "text-muted-foreground shrink-0",
                  size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"
                )}
              />
              {displayLabel ? (
                <span className="truncate text-foreground font-medium">
                  {displayLabel}
                </span>
              ) : (
                <span className="truncate text-muted-foreground font-normal">
                  {placeholder}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {clearable && value && !disabled && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="rounded-full p-0.5 opacity-60 hover:opacity-100 focus:outline-none cursor-pointer"
                >
                  <X className="h-3 w-3 text-muted-foreground" />
                </button>
              )}
            </div>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Positioner
              side="bottom"
              sideOffset={6}
              align="start"
              data-slot="calendar-positioner"
              className="isolate z-[100] pointer-events-auto"
            >
              <Popover.Popup
                data-slot="calendar-content"
                className="group relative rounded-2xl border border-border bg-popover/95 p-3 text-popover-foreground shadow-xl backdrop-blur-md pointer-events-auto transition-[scale,opacity] duration-100 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0"
              >
                <CalendarGrid
                  currentDate={parsedDate}
                  onSelectDate={handleSelectDate}
                  min={min}
                  max={max}
                />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>

        {error && (
          <p role="alert" className="mt-1 text-xs font-medium text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  }
);

Calendar.displayName = "Calendar";

export const CalendarInput = Calendar;
export default Calendar;
