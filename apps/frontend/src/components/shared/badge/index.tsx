import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-input)] px-2.5 py-0.5 text-xs font-medium tracking-tight transition-colors whitespace-nowrap select-none",
  {
    variants: {
      variant: {
        default: "bg-brand text-brand-ink border border-transparent",
        secondary: "bg-paper-2 text-ink-2 border border-rule",
        brand: "bg-brand-soft text-brand border border-brand/25",
        accent: "bg-signal-soft text-signal-deep border border-signal/25",
        success: "bg-success-bg text-success border border-success/25",
        warning: "bg-warning-bg text-warning border border-warning/25",
        destructive: "bg-error-bg text-error border border-error/25",
        outline: "border border-rule text-foreground bg-transparent",
        glass: "coral-stock border border-rule text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  icon?: ReactNode;
  handleIconClick?: () => void;
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      className,
      variant = "default",
      icon,
      children,
      handleIconClick,
      ...props
    },
    ref,
  ) => {
    return (
      <span
        ref={ref}
        data-slot="badge"
        className={cn(badgeVariants({ variant }), className)}
        {...props}
      >
        {icon && (
          <span
            className="inline-flex items-center justify-center cursor-pointer"
            onClick={handleIconClick}
          >
            {icon}
          </span>
        )}
        {children}
      </span>
    );
  },
);
Badge.displayName = "Badge";
