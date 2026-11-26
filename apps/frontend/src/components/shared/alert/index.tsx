import { type ReactNode, forwardRef, type HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

export const alertVariants = cva(
  "relative w-full rounded-2xl border p-4 text-sm transition-all duration-200 [&>svg]:size-4 [&>svg]:shrink-0 flex items-start gap-3.5",
  {
    variants: {
      variant: {
        default:
          "bg-blue-500/[0.08] border-blue-500/20 text-foreground dark:bg-blue-500/15 dark:border-blue-500/30 [&>svg]:text-blue-500",
        destructive:
          "bg-red-500/[0.08] border-red-500/20 text-foreground dark:bg-red-500/15 dark:border-red-500/30 [&>svg]:text-red-500",
        success:
          "bg-emerald-500/[0.08] border-emerald-500/20 text-foreground dark:bg-emerald-500/15 dark:border-emerald-500/30 [&>svg]:text-emerald-500",
        warning:
          "bg-amber-500/[0.08] border-amber-500/20 text-foreground dark:bg-amber-500/15 dark:border-amber-500/30 [&>svg]:text-amber-500",
        info:
          "bg-blue-500/[0.08] border-blue-500/20 text-foreground dark:bg-blue-500/15 dark:border-blue-500/30 [&>svg]:text-blue-500",
        secondary:
          "bg-zinc-500/[0.08] border-zinc-500/20 text-foreground dark:bg-zinc-400/15 dark:border-zinc-500/30 [&>svg]:text-zinc-500",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export const AlertTitle = forwardRef<HTMLParagraphElement, HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h5
      ref={ref}
      data-slot="alert-title"
      className={cn("font-semibold leading-none tracking-tight text-foreground", className)}
      {...props}
    />
  )
);
AlertTitle.displayName = "AlertTitle";

export const AlertDescription = forwardRef<HTMLParagraphElement, HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="alert-description"
      className={cn("text-xs text-muted-foreground leading-relaxed mt-1", className)}
      {...props}
    />
  )
);
AlertDescription.displayName = "AlertDescription";

export interface AlertProps
  extends HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  title?: string;
  description?: string;
  icon?: ReactNode;
  onClose?: () => void;
  dismissible?: boolean;
}

const defaultIcons: Record<string, ReactNode> = {
  default: <Info className="size-4 shrink-0 text-blue-500" aria-hidden="true" />,
  destructive: <AlertCircle className="size-4 shrink-0 text-red-500" aria-hidden="true" />,
  success: <CheckCircle2 className="size-4 shrink-0 text-emerald-500" aria-hidden="true" />,
  warning: <AlertTriangle className="size-4 shrink-0 text-amber-500" aria-hidden="true" />,
  info: <Info className="size-4 shrink-0 text-blue-500" aria-hidden="true" />,
  secondary: <Info className="size-4 shrink-0 text-zinc-500" aria-hidden="true" />,
};

export const Alert = forwardRef<HTMLDivElement, AlertProps>(
  (
    {
      className,
      variant = "default",
      title,
      description,
      icon,
      onClose,
      dismissible = false,
      children,
      role,
      ...props
    },
    ref
  ) => {
    const selectedIcon = icon !== undefined ? icon : defaultIcons[variant ?? "default"];
    const defaultRole = variant === "destructive" ? "alert" : "status";

    return (
      <div
        ref={ref}
        role={role ?? defaultRole}
        data-slot="alert"
        className={cn(alertVariants({ variant }), "relative pr-10", className)}
        {...props}
      >
        {selectedIcon}
        <div className="flex-1 space-y-0.5">
          {title && <AlertTitle>{title}</AlertTitle>}
          {description && <AlertDescription>{description}</AlertDescription>}
          {children}
        </div>
        {(dismissible || onClose) && (
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10"
            aria-label="Dismiss alert"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>
    );
  }
);
Alert.displayName = "Alert";
