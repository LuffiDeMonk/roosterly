"use client";

import * as React from "react";
import { Calendar as CalendarIcon } from "lucide-react";
import { cn } from "../../../lib/utils";
import { Dropdown } from "../dropdown";
import { Label } from "../label";
import { Calendar, type DateRange } from "../../ui/calendar";
import { FIELD_SIZE_CLASSES, type FieldSize } from "../field-size";
import { formatDate, parseDate } from "./date-utils";

export type DatePickerMode = "single" | "range";

export interface BaseDatePickerProps {
  /** Label text displayed above the control */
  label?: string;
  /** Sizing variant matching design system: 'default' (h-11), 'sm' (h-9), 'lg' (h-12) */
  size?: FieldSize;
  /** Validation error message displayed below the input */
  error?: string;
  /** Helper subtext displayed below the input */
  helperText?: string;
  /** Whether the date picker is disabled */
  disabled?: boolean;
  /** Whether to show the clear button when a date is selected */
  allowClear?: boolean;
  /** Additional CSS classes for the trigger button */
  className?: string;
  /** Minimum selectable date */
  minDate?: Date | string;
  /** Maximum selectable date */
  maxDate?: Date | string;
  /** Custom function to determine if a specific date is disabled */
  disabledDates?: (date: Date) => boolean;
  /** Start year for the year navigation dropdown */
  fromYear?: number;
  /** End year for the year navigation dropdown */
  toYear?: number;
  /** Display date format (e.g. YYYY-MM-DD, MMMM DD, YYYY) */
  format?: string;
}

export interface SingleDatePickerProps extends BaseDatePickerProps {
  /** Single date selection mode */
  mode?: "single";
  /** Controlled selected date */
  value?: Date | string | null;
  /** Initial date value when uncontrolled */
  defaultValue?: Date | string | null;
  /** Callback fired when selected date changes */
  onChange?: (date: any) => void;
  /** Placeholder text for single date picker */
  placeholder?: string;
}

export interface RangeDatePickerProps extends BaseDatePickerProps {
  /** Date range selection mode */
  mode: "range";
  /** Controlled selected date range */
  value?: DateRange | null;
  /** Initial date range when uncontrolled */
  defaultValue?: DateRange | null;
  /** Callback fired when date range changes */
  onChange?: (range: DateRange | null) => void;
  /** Placeholder text tuple or string for range picker */
  placeholder?: [string, string] | string;
}

export type DatePickerProps = SingleDatePickerProps | RangeDatePickerProps;

const SingleDatePicker = React.forwardRef<HTMLDivElement, SingleDatePickerProps>((
  {
    value: controlledValue,
    defaultValue = null,
    onChange,
    placeholder = "Select date",
    label,
    size = "default",
    error,
    helperText,
    disabled = false,
    className,
    minDate,
    maxDate,
    disabledDates,
    fromYear,
    toYear,
    format = "YYYY-MM-DD",
  },
  ref
) => {
  const [internalDate, setInternalDate] = React.useState<Date | null>(() =>
    parseDate(defaultValue)
  );
  const [open, setOpen] = React.useState(false);

  const selectedDate = React.useMemo(() => {
    return parseDate(controlledValue !== undefined ? controlledValue : internalDate);
  }, [controlledValue, internalDate]);

  const handleSelect = (date: Date | undefined) => {
    const nextDate = date ?? null;
    if (controlledValue === undefined) {
      setInternalDate(nextDate);
    }
    if (typeof controlledValue === "string") {
      onChange?.(nextDate ? formatDate(nextDate, format) : "");
    } else {
      onChange?.(nextDate);
    }
    if (nextDate) {
      setOpen(false);
    }
  };

  const formattedDisplay = selectedDate ? formatDate(selectedDate, format) : "";
  const parsedMin = React.useMemo(() => parseDate(minDate) || undefined, [minDate]);
  const parsedMax = React.useMemo(() => parseDate(maxDate) || undefined, [maxDate]);

    const sizeClasses = FIELD_SIZE_CLASSES[size] || FIELD_SIZE_CLASSES.default;

    return (
      <div ref={ref} className="flex w-full flex-col">
        {label && (
          <Label className={cn("mb-1.5 block font-medium text-foreground", size === "sm" ? "text-xs" : "text-sm")}>
            {label}
          </Label>
        )}

        <Dropdown
          open={open}
          onOpenChange={setOpen}
          trigger={["click"]}
          placement="bottomLeft"
          disabled={disabled}
          menu={{ items: [] }}
          overlayClassName="w-auto max-w-none p-0 overflow-visible border border-border shadow-xl rounded-2xl bg-popover"
          dropdownRender={() => (
            <div
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className="p-0 bg-popover rounded-2xl"
            >
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={handleSelect}
                minDate={parsedMin}
                maxDate={parsedMax}
                disabledDates={disabledDates}
                fromYear={fromYear}
                toYear={toYear}
              />
            </div>
          )}
        >
          <button
            type="button"
            disabled={disabled}
            aria-label={label || placeholder}
            className={cn(
              "flex w-full items-center gap-2 border border-input bg-card text-left text-foreground transition-all hover:bg-muted/40",
              "focus-visible:border-primary focus-visible:outline-none focus-visible:ring-0",
              "disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer shadow-2xs",
              sizeClasses,
              error && "border-destructive focus-visible:border-destructive",
              className
            )}
          >
            <CalendarIcon className={cn("shrink-0 text-muted-foreground", size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4")} />
            {formattedDisplay ? (
              <span className="truncate font-medium text-foreground">
                {formattedDisplay}
              </span>
            ) : (
              <span className="truncate font-normal text-muted-foreground">
                {placeholder}
              </span>
            )}
          </button>
        </Dropdown>

      {error && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">
          {error}
        </p>
      )}
      {helperText && !error && (
        <p className="mt-1.5 text-xs text-muted-foreground">{helperText}</p>
      )}
    </div>
  );
});
SingleDatePicker.displayName = "SingleDatePicker";

const RangeDatePicker = React.forwardRef<HTMLDivElement, RangeDatePickerProps>((
  {
    value: controlledValue,
    defaultValue = null,
    onChange,
    placeholder = ["Start date", "End date"],
    label,
    size = "default",
    error,
    helperText,
    disabled = false,
    className,
    minDate,
    maxDate,
    disabledDates,
    fromYear,
    toYear,
    format = "YYYY-MM-DD",
  },
  ref
) => {
  const [internalRange, setInternalRange] = React.useState<DateRange | null>(
    defaultValue
  );
  const [open, setOpen] = React.useState(false);

  const selectedRange =
    controlledValue !== undefined ? controlledValue : internalRange;

  const handleSelect = (range: DateRange | undefined) => {
    const nextRange = range ?? null;
    if (controlledValue === undefined) {
      setInternalRange(nextRange);
    }
    onChange?.(nextRange);
    if (nextRange?.from && nextRange?.to) {
      setOpen(false);
    }
  };

  const startPlaceholder = Array.isArray(placeholder)
    ? placeholder[0]
    : placeholder;
  const endPlaceholder = Array.isArray(placeholder)
    ? placeholder[1]
    : placeholder;

  const fromFormatted = selectedRange?.from
    ? formatDate(selectedRange.from, format)
    : "";
  const toFormatted = selectedRange?.to
    ? formatDate(selectedRange.to, format)
    : "";

  const parsedMin = React.useMemo(() => parseDate(minDate) || undefined, [minDate]);
  const parsedMax = React.useMemo(() => parseDate(maxDate) || undefined, [maxDate]);

    const sizeClasses = FIELD_SIZE_CLASSES[size] || FIELD_SIZE_CLASSES.default;

    return (
      <div ref={ref} className="flex w-full flex-col">
        {label && (
          <Label className={cn("mb-1.5 block font-medium text-foreground", size === "sm" ? "text-xs" : "text-sm")}>
            {label}
          </Label>
        )}

        <Dropdown
          open={open}
          onOpenChange={setOpen}
          trigger={["click"]}
          placement="bottomLeft"
          disabled={disabled}
          menu={{ items: [] }}
          overlayClassName="w-auto max-w-none p-0 overflow-visible border border-border shadow-xl rounded-2xl bg-popover"
          dropdownRender={() => (
            <div
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className="p-0 bg-popover rounded-2xl"
            >
              <Calendar
                mode="range"
                selected={selectedRange}
                onSelect={handleSelect}
                minDate={parsedMin}
                maxDate={parsedMax}
                disabledDates={disabledDates}
                fromYear={fromYear}
                toYear={toYear}
              />
            </div>
          )}
        >
          <button
            type="button"
            disabled={disabled}
            aria-label={
              label ||
              (Array.isArray(placeholder)
                ? placeholder.join(" to ")
                : placeholder)
            }
            className={cn(
              "flex w-full items-center gap-2 border border-input bg-card text-left text-foreground transition-all hover:bg-muted/40",
              "focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
              "disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer shadow-2xs",
              sizeClasses,
              error && "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20",
              className
            )}
          >
            <CalendarIcon className={cn("shrink-0 text-muted-foreground", size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4")} />
          {fromFormatted ? (
            <div className="flex items-center gap-1.5 truncate text-xs">
              <span className="font-medium text-foreground">
                {fromFormatted}
              </span>
              <span className="text-muted-foreground">to</span>
              {toFormatted ? (
                <span className="font-medium text-foreground">
                  {toFormatted}
                </span>
              ) : (
                <span className="text-muted-foreground">
                  {endPlaceholder}
                </span>
              )}
            </div>
          ) : (
            <span className="truncate font-normal text-muted-foreground text-xs">
              {startPlaceholder} ~ {endPlaceholder}
            </span>
          )}
        </button>
      </Dropdown>

      {error && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">
          {error}
        </p>
      )}
      {helperText && !error && (
        <p className="mt-1.5 text-xs text-muted-foreground">{helperText}</p>
      )}
    </div>
  );
});
RangeDatePicker.displayName = "RangeDatePicker";

export const DatePicker = React.forwardRef<HTMLDivElement, DatePickerProps>((props, ref) => {
  if (props.mode === "range") {
    return <RangeDatePicker ref={ref} {...props} />;
  }
  return <SingleDatePicker ref={ref} {...props} />;
});
DatePicker.displayName = "DatePicker";

export default DatePicker;
