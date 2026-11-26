import {
  useId,
  forwardRef,
  type ChangeEvent,
  type ComponentProps,
  type ReactNode,
  type ElementRef,
} from "react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Label } from "@/components/shared/label";
import { cn } from "@/lib/utils";

export interface InputProps extends Omit<ComponentProps<typeof InputGroupInput>, "size"> {
  /**
   * Sizing variant matching design system: 'default' (h-11), 'sm' (h-9), 'lg' (h-12).
   */
  size?: "default" | "sm" | "lg";
  /**
   * Label text rendered above the input.
   */
  label?: ReactNode;
  /**
   * Optional custom className for the label.
   */
  labelClassName?: string;
  /**
   * Optional variant for the label (default, uppercase, muted).
   * Defaults to 'default' per design system rules.
   */
  labelVariant?: "default" | "uppercase" | "muted";
  /**
   * Error message rendered below the input. Also sets the invalid state.
   */
  error?: string;
  /**
   * Helper text rendered below the input when there is no error.
   */
  helperText?: string;
  /**
   * Content rendered before the control, typically an icon.
   */
  startIcon?: ReactNode;
  /**
   * Content rendered after the control, typically an icon.
   */
  endIcon?: ReactNode;
  /**
   * When true, strips common SQL-injection patterns from the value before it
   * propagates to `onChange` and to the field itself.
   */
  preventSqlInjection?: boolean;
  /**
   * Additional SQL-injection patterns to strip, merged with the defaults.
   */
  sqlInjectionPatterns?: RegExp[];
  /**
   * Container className.
   */
  containerClassName?: string;
}

const DEFAULT_SQL_PATTERNS: RegExp[] = [
  /\b(SELECT|INSERT|UPDATE|DELETE|DROP|UNION|ALTER|CREATE|TRUNCATE|EXEC|EXECUTE)\b/gi,
  /--|\/\*|\*\/|;/g,
  /\b(OR|AND)\b\s+['"]?[^'"]*['"]?\s*=\s*['"]?[^'"]*['"]?/gi,
];

export function sanitizeSqlInjection(
  value: string,
  extraPatterns: RegExp[] = []
): string {
  return [...DEFAULT_SQL_PATTERNS, ...extraPatterns].reduce(
    (result, pattern) => result.replace(pattern, ""),
    value
  );
}

export const Input = forwardRef<ElementRef<typeof InputGroupInput>, InputProps>(
  (
    {
      className,
      containerClassName,
      size = "default",
      type = "text",
      label,
      labelClassName,
      labelVariant = "default",
      error,
      helperText,
      startIcon,
      endIcon,
      preventSqlInjection = false,
      sqlInjectionPatterns = [],
      onChange,
      id,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = error ? `${inputId}-error` : undefined;
    const helperId = helperText ? `${inputId}-helper` : undefined;

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
      if (preventSqlInjection) {
        const sanitized = sanitizeSqlInjection(
          event.target.value,
          sqlInjectionPatterns
        );
        if (sanitized !== event.target.value) {
          event.target.value = sanitized;
        }
      }

      onChange?.(event);
    };

    const controlProps = {
      id: inputId,
      type,
      "aria-invalid": error ? true : undefined,
      "aria-describedby":
        [errorId, helperId].filter(Boolean).join(" ") || undefined,
      onChange: handleChange,
      ref,
      ...props,
    };

    return (
      <div className={cn("w-full", containerClassName)}>
        {label && (
          <Label
            htmlFor={inputId}
            variant={labelVariant}
            size={size === "sm" ? "sm" : "default"}
            className={cn("mb-1.5 block text-sm font-medium text-foreground", labelClassName)}
          >
            {label}
          </Label>
        )}

        <InputGroup
          size={size}
          className={cn(
            error &&
              "border-destructive focus-within:border-destructive",
            className
          )}
        >
          {startIcon && (
            <InputGroupAddon align="inline-start" className="text-muted-foreground/80 pl-3.5 pr-1">
              {startIcon}
            </InputGroupAddon>
          )}
          <InputGroupInput {...controlProps} />
          {endIcon && (
            <InputGroupAddon align="inline-end" className="text-muted-foreground/80 pr-3.5 pl-1">
              {endIcon}
            </InputGroupAddon>
          )}
        </InputGroup>

        {error && (
          <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-destructive">
            {error}
          </p>
        )}
        {helperText && !error && (
          <p id={helperId} className="mt-1.5 text-xs text-muted-foreground">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";
