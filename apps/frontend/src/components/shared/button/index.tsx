import {
  type ButtonHTMLAttributes,
  type ReactNode,
  forwardRef,
} from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "@radix-ui/react-slot";
import { Spinner } from "@/components/shared/spinner";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out select-none active:translate-y-px focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-55 disabled:cursor-not-allowed [&>svg]:size-4 [&>svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary-hover shadow-[inset_0_1px_0_rgba(255,255,255,0.16),var(--shadow-card)]",
        accent:
          "bg-signal text-signal-ink hover:bg-signal-hover shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_16px_-6px_color-mix(in_oklab,var(--signal)_50%,transparent)]",
        secondary:
          "bg-paper-2 text-ink-2 hover:bg-paper-3 hover:text-ink border border-border",
        tinted:
          "bg-brand-soft text-brand hover:bg-brand-soft/80 border border-brand/20",
        outline:
          "border border-input bg-card text-foreground hover:border-brand/45 hover:bg-brand-surface active:bg-paper-3 shadow-[0_1px_2px_rgba(14,27,38,0.04)]",
        ghost:
          "text-foreground hover:bg-brand-soft/60 hover:text-brand active:bg-brand-soft",
        destructive:
          "bg-destructive text-destructive-foreground hover:opacity-95 shadow-[var(--shadow-card)]",
        "destructive-tinted":
          "bg-error-bg text-error hover:opacity-90 border border-error/25",
        glass:
          "coral-stock text-foreground hover:bg-brand-surface",
        link: "text-brand hover:text-brand-hover underline-offset-4 hover:underline p-0 h-auto font-medium active:translate-y-0",
        text: "text-signal-deep hover:opacity-80 p-0 h-auto font-medium active:translate-y-0",
      },
      size: {
        default: "h-11 px-4 text-sm rounded-[var(--radius-stock)]",
        sm: "h-9 px-3 text-xs rounded-[var(--radius-input)]",
        lg: "h-12 px-6 text-base rounded-[var(--radius-stock)]",
        icon: "size-11 p-0 rounded-[var(--radius-stock)]",
        "icon-sm": "size-9 p-0 rounded-[var(--radius-input)]",
        pill: "h-11 px-5 rounded-[var(--radius-stock)] text-sm",
        "pill-sm": "h-9 px-3.5 rounded-[var(--radius-input)] text-xs",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  asChild?: boolean;
  icon?: ReactNode;
  iconPosition?: "left" | "right";
  startIcon?: ReactNode;
  endIcon?: ReactNode;
  children?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "default",
      size = "default",
      loading = false,
      asChild = false,
      icon,
      iconPosition = "left",
      startIcon,
      endIcon,
      children,
      disabled,
      ...props
    },
    ref,
  ) => {
    const Component = asChild ? Slot : "button";
    const effectiveStartIcon =
      startIcon || (iconPosition === "left" ? icon : undefined);
    const effectiveEndIcon =
      endIcon || (iconPosition === "right" ? icon : undefined);

    if (asChild) {
      return (
        <Component
          ref={ref}
          className={cn(buttonVariants({ variant, size, className }))}
          {...props}
        >
          {children}
        </Component>
      );
    }

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      >
        {loading ? (
          <Spinner size="sm" className="size-4 text-current" />
        ) : (
          effectiveStartIcon && (
            <span className="inline-flex shrink-0">{effectiveStartIcon}</span>
          )
        )}
        {children}
        {!loading && effectiveEndIcon && (
          <span className="inline-flex shrink-0">{effectiveEndIcon}</span>
        )}
      </button>
    );
  },
);
Button.displayName = "Button";
