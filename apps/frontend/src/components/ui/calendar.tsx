import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, type SelectOption } from "@/components/shared/select";

export interface DateRange {
  from?: Date | null;
  to?: Date | null;
}

export interface CalendarBaseProps {
  className?: string;
  minDate?: Date;
  maxDate?: Date;
  disabledDates?: (date: Date) => boolean;
  fromYear?: number;
  toYear?: number;
}

export interface SingleCalendarProps extends CalendarBaseProps {
  mode?: "single";
  selected?: Date | null;
  onSelect?: (date: Date | undefined) => void;
}

export interface RangeCalendarProps extends CalendarBaseProps {
  mode: "range";
  selected?: DateRange | null;
  onSelect?: (range: DateRange | undefined) => void;
}

export type CalendarProps = SingleCalendarProps | RangeCalendarProps;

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

const WEEKDAY_NAMES = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function isSameDay(d1?: Date | null, d2?: Date | null): boolean {
  if (!d1 || !d2) return false;
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

function isDateInRange(date: Date, range?: DateRange | null): boolean {
  if (!range?.from || !range?.to) return false;
  const start = new Date(
    range.from.getFullYear(),
    range.from.getMonth(),
    range.from.getDate()
  ).getTime();
  const end = new Date(
    range.to.getFullYear(),
    range.to.getMonth(),
    range.to.getDate()
  ).getTime();
  const current = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ).getTime();

  const min = Math.min(start, end);
  const max = Math.max(start, end);

  return current >= min && current <= max;
}

export function Calendar(props: CalendarProps) {
  const {
    className,
    minDate,
    maxDate,
    disabledDates,
    fromYear = 1970,
    toYear = 2050,
  } = props;

  // Determine initial view date
  const initialDate = React.useMemo(() => {
    if (props.mode === "range") {
      return props.selected?.from || new Date();
    }
    return props.selected || new Date();
  }, [props.mode, props.selected]);

  const [viewDate, setViewDate] = React.useState<Date>(() => new Date(initialDate));

  React.useEffect(() => {
    if (props.mode === "range" && props.selected?.from) {
      setViewDate(new Date(props.selected.from));
    } else if (props.mode !== "range" && props.selected) {
      setViewDate(new Date(props.selected));
    }
  }, [props.mode, props.selected]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const prevMonth = () => {
    setViewDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setViewDate(new Date(year, month + 1, 1));
  };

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

  const jumpToToday = () => {
    const now = new Date();
    setViewDate(now);
    if (props.mode === "single" || !props.mode) {
      props.onSelect?.(now);
    }
  };

  // Build grid days
  const calendarCells = React.useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    // Monday start: 0 = Mon, 6 = Sun
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = lastDay.getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells: Array<{
      date: Date;
      dayNum: number;
      isCurrentMonth: boolean;
      isDisabled: boolean;
    }> = [];

    // Previous month padding
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevD = new Date(year, month - 1, d);
      let disabled = false;
      if (minDate && prevD < new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())) {
        disabled = true;
      }
      if (maxDate && prevD > new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate())) {
        disabled = true;
      }
      if (disabledDates && disabledDates(prevD)) {
        disabled = true;
      }
      cells.push({
        date: prevD,
        dayNum: d,
        isCurrentMonth: false,
        isDisabled: disabled,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const currD = new Date(year, month, d);
      let disabled = false;
      if (minDate && currD < new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())) {
        disabled = true;
      }
      if (maxDate && currD > new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate())) {
        disabled = true;
      }
      if (disabledDates && disabledDates(currD)) {
        disabled = true;
      }
      cells.push({
        date: currD,
        dayNum: d,
        isCurrentMonth: true,
        isDisabled: disabled,
      });
    }

    // Next month padding
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const nextD = new Date(year, month + 1, d);
      let disabled = false;
      if (minDate && nextD < new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())) {
        disabled = true;
      }
      if (maxDate && nextD > new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate())) {
        disabled = true;
      }
      if (disabledDates && disabledDates(nextD)) {
        disabled = true;
      }
      cells.push({
        date: nextD,
        dayNum: d,
        isCurrentMonth: false,
        isDisabled: disabled,
      });
    }

    return cells;
  }, [year, month, minDate, maxDate, disabledDates]);

  const today = React.useMemo(() => new Date(), []);

  const handleCellClick = (cellDate: Date) => {
    if (props.mode === "range") {
      const currentRange = props.selected;
      if (!currentRange?.from || (currentRange.from && currentRange.to)) {
        // Start a new range
        props.onSelect?.({ from: cellDate, to: null });
      } else {
        // Complete the range
        if (cellDate < currentRange.from) {
          props.onSelect?.({ from: cellDate, to: currentRange.from });
        } else {
          props.onSelect?.({ from: currentRange.from, to: cellDate });
        }
      }
    } else {
      props.onSelect?.(cellDate);
    }
  };

  const monthOptions: SelectOption[] = React.useMemo(() => {
    return MONTH_NAMES.map((mName, idx) => ({
      label: mName,
      value: String(idx),
    }));
  }, []);

  const yearOptions: SelectOption[] = React.useMemo(() => {
    const list: SelectOption[] = [];
    for (let y = fromYear; y <= toYear; y++) {
      list.push({ label: String(y), value: String(y) });
    }
    return list;
  }, [fromYear, toYear]);

  return (
    <div className={cn("w-[308px] select-none p-3 bg-popover rounded-2xl", className)}>
      {/* Header with Month/Year selectors & Navigation buttons */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/60">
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
            className="flex h-7 px-2 items-center justify-center rounded-[var(--radius-input)] text-[11px] font-semibold text-ink-muted hover:bg-paper-2 hover:text-foreground transition-colors cursor-pointer"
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

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 text-center mb-1">
        {WEEKDAY_NAMES.map((d) => (
          <div
            key={d}
            className="text-xs font-medium text-muted-foreground py-1"
          >
            {d}
          </div>
        ))}
      </div>

      {/* Day Cells Grid */}
      <div className="grid grid-cols-7 gap-1">
        {calendarCells.map((cell, idx) => {
          const isToday = isSameDay(cell.date, today);

          let isSelected = false;
          let isInRange = false;
          let isRangeStart = false;
          let isRangeEnd = false;

          if (props.mode === "range") {
            const range = props.selected;
            isRangeStart = Boolean(range?.from && isSameDay(cell.date, range.from));
            isRangeEnd = Boolean(range?.to && isSameDay(cell.date, range.to));
            isSelected = isRangeStart || isRangeEnd;
            isInRange = Boolean(isDateInRange(cell.date, range));
          } else {
            isSelected = Boolean(props.selected && isSameDay(cell.date, props.selected));
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={cell.isDisabled}
              onClick={() => handleCellClick(cell.date)}
              className={cn(
                "flex h-7 w-full items-center justify-center text-xs transition-colors cursor-pointer font-medium",
                isSelected
                  ? "bg-primary text-primary-foreground font-semibold rounded-[var(--radius-input)] z-10 shadow-xs"
                  : isInRange
                  ? "bg-brand-soft text-brand rounded-none"
                  : isToday
                  ? "border border-signal-deep/60 bg-signal-soft/50 text-signal-deep font-semibold rounded-[var(--radius-input)] hover:bg-signal-soft"
                  : cell.isCurrentMonth
                  ? "text-foreground hover:bg-brand-soft/60 rounded-[var(--radius-input)]"
                  : "text-muted-foreground/45 hover:bg-muted/50 rounded-[var(--radius-input)]",
                isRangeStart && "rounded-l-[var(--radius-input)]",
                isRangeEnd && "rounded-r-[var(--radius-input)]",
                cell.isDisabled &&
                  "opacity-35 pointer-events-none cursor-not-allowed hover:bg-transparent"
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

export default Calendar;
