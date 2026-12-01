import { type ReactNode, forwardRef, type HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const alertVariants = cva(
  "relative w-full rounded-[var(--radius-card)] border p-4 text-sm transition-colors duration-200 [&>svg]:size-4 [&>svg]:shrink-0 flex items-start gap-3.5",
  {
    variants: {
      variant: {
        default:
          "bg-info-bg border-info/25 text-foreground [&>svg]:text-info",
        destructive:
          "bg-error-bg border-error/25 text-foreground [&>svg]:text-error",
        success:
          "bg-success-bg border-success/25 text-foreground [&>svg]:text-success",
        warning:
          "bg-warning-bg border-warning/25 text-foreground [&>svg]:text-warning",
        info: "bg-info-bg border-info/25 text-foreground [&>svg]:text-info",
        secondary:
          "bg-paper-2 border-rule text-foreground [&>svg]:text-ink-muted",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export const AlertTitle = forwardRef<
  HTMLParagraphElement,
  HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h5
    ref={ref}
    data-slot="alert-title"
    className={cn(
      "font-semibold leading-none tracking-tight text-foreground",
      className,
    )}
    {...props}
  />
));
AlertTitle.displayName = "AlertTitle";

export const AlertDescription = forwardRef<
  HTMLParagraphElement,
  HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    data-slot="alert-description"
    className={cn(
      "text-xs text-muted-foreground leading-relaxed mt-1",
      className,
    )}
    {...props}
  />
));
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
  default: <Info className="size-4 shrink-0 text-info" aria-hidden="true" />,
  destructive: (
    <AlertCircle className="size-4 shrink-0 text-error" aria-hidden="true" />
  ),
  success: (
    <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
  ),
  warning: (
    <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden="true" />
  ),
  info: <Info className="size-4 shrink-0 text-info" aria-hidden="true" />,
  secondary: (
    <Info className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
  ),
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
    ref,
  ) => {
    const selectedIcon =
      icon !== undefined ? icon : defaultIcons[variant ?? "default"];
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
            className="absolute right-3 top-3 flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-paper-3 hover:text-foreground"
            aria-label="Dismiss alert"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>
    );
  },
);
Alert.displayName = "Alert";
