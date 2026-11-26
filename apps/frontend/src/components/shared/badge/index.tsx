import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-tight transition-colors whitespace-nowrap select-none",
  {
    variants: {
      variant: {
        default:
          "bg-blue-500/10 text-blue-600 border border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/30",
        secondary:
          "bg-zinc-500/10 text-zinc-700 border border-zinc-500/20 dark:bg-zinc-400/20 dark:text-zinc-300 dark:border-zinc-500/30",
        success:
          "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30",
        warning:
          "bg-amber-500/10 text-amber-700 border border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30",
        destructive:
          "bg-red-500/10 text-red-600 border border-red-500/20 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/30",
        outline:
          "border border-black/10 dark:border-white/15 text-foreground bg-transparent",
        glass:
          "backdrop-blur-md bg-white/60 dark:bg-zinc-900/60 border border-white/20 dark:border-white/10 text-foreground shadow-xs",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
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
    ref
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
  }
);
Badge.displayName = "Badge";
