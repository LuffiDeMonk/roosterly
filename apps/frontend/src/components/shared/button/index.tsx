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
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-all duration-150 ease-out outline-none select-none active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-primary/20 disabled:pointer-events-none disabled:opacity-40 [&>svg]:size-4 [&>svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:brightness-105 active:brightness-95 shadow-[0_1px_2px_rgba(0,0,0,0.08)]",
        secondary:
          "bg-zinc-100 text-zinc-900 hover:bg-zinc-200/80 active:bg-zinc-200 border border-black/[0.04] dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700/80 dark:border-white/[0.06]",
        tinted:
          "bg-primary/10 text-primary hover:bg-primary/15 active:bg-primary/20 dark:bg-primary/20 dark:hover:bg-primary/25",
        outline:
          "border border-black/10 dark:border-white/15 bg-background/50 backdrop-blur-sm text-foreground hover:bg-muted active:bg-muted/80",
        ghost:
          "text-foreground hover:bg-black/[0.04] dark:hover:bg-white/[0.06] active:bg-black/[0.08] dark:active:bg-white/[0.1]",
        destructive:
          "bg-destructive text-destructive-foreground hover:brightness-105 active:brightness-95 shadow-[0_1px_2px_rgba(0,0,0,0.08)]",
        "destructive-tinted":
          "bg-destructive/10 text-destructive hover:bg-destructive/15 active:bg-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/25",
        glass:
          "backdrop-blur-xl bg-white/70 dark:bg-zinc-900/70 border border-white/30 dark:border-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.06)] hover:bg-white/90 dark:hover:bg-zinc-900/90 text-foreground",
        link:
          "text-primary underline-offset-4 hover:underline p-0 h-auto font-normal active:scale-100",
        text:
          "text-primary hover:opacity-80 p-0 h-auto font-medium active:scale-100",
      },
      size: {
        default: "h-11 px-4 text-sm rounded-xl", // Apple 44px HIG target
        sm: "h-9 px-3 text-xs rounded-lg",
        lg: "h-12 px-6 text-base rounded-xl",
        icon: "size-11 p-0 rounded-xl", // Apple 44px hit region
        "icon-sm": "size-9 p-0 rounded-lg",
        pill: "h-11 px-5 rounded-full text-sm",
        "pill-sm": "h-9 px-3.5 rounded-full text-xs",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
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
    ref
  ) => {
    const Component = asChild ? Slot : "button";
    const effectiveStartIcon = startIcon || (iconPosition === "left" ? icon : undefined);
    const effectiveEndIcon = endIcon || (iconPosition === "right" ? icon : undefined);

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
          <Spinner size="sm" className="size-4 animate-spin text-current" />
        ) : (
          effectiveStartIcon && <span className="inline-flex shrink-0">{effectiveStartIcon}</span>
        )}
        {children}
        {!loading && effectiveEndIcon && (
          <span className="inline-flex shrink-0">{effectiveEndIcon}</span>
        )}
      </button>
    );
  }
);
Button.displayName = "Button";
