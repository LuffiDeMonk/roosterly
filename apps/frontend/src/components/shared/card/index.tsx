import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const cardVariants = cva(
  "group/card flex flex-col text-sm text-foreground transition-[background-color,border-color,box-shadow] duration-200 ease-out",
  {
    variants: {
      variant: {
        default:
          "rounded-[var(--radius-card)] border border-border bg-card text-card-foreground shadow-[var(--shadow-card)]",
        elevated:
          "rounded-[var(--radius-card)] border border-border/80 bg-card text-card-foreground shadow-[var(--cast-stock)] hover:-translate-y-0.5",
        glass:
          "rounded-[var(--radius-card)] coral-stock text-card-foreground",
        flat: "rounded-[var(--radius-card)] bg-brand-surface border border-brand/15",
        brand:
          "rounded-[var(--radius-card)] border border-brand/20 bg-brand-surface text-card-foreground shadow-[var(--shadow-card)]",
        banner:
          "rounded-[var(--radius-card)] ward-banner border-0",
        interactive:
          "rounded-[var(--radius-card)] border border-border bg-card text-card-foreground shadow-[var(--shadow-card)] hover:border-brand/45 hover:shadow-[var(--cast-stock)] cursor-pointer",
      },
      size: {
        default: "p-5 sm:p-6 gap-4",
        sm: "p-4 gap-3",
        lg: "p-6 sm:p-8 gap-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface CardProps
  extends HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {
  children?: ReactNode;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <div
        ref={ref}
        data-slot="card"
        className={cn(cardVariants({ variant, size, className }))}
        {...props}
      />
    );
  },
);
Card.displayName = "Card";

export interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
}

export const CardHeader = forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        data-slot="card-header"
        className={cn("flex flex-col space-y-1.5", className)}
        {...props}
      />
    );
  },
);
CardHeader.displayName = "CardHeader";

export interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  children?: ReactNode;
}

export const CardTitle = forwardRef<HTMLHeadingElement, CardTitleProps>(
  ({ className, ...props }, ref) => {
    return (
      <h3
        ref={ref}
        data-slot="card-title"
        className={cn(
          "text-base sm:text-lg font-semibold tracking-tight text-foreground",
          className,
        )}
        {...props}
      />
    );
  },
);
CardTitle.displayName = "CardTitle";

export interface CardDescriptionProps
  extends HTMLAttributes<HTMLParagraphElement> {
  children?: ReactNode;
}

export const CardDescription = forwardRef<
  HTMLParagraphElement,
  CardDescriptionProps
>(({ className, ...props }, ref) => {
  return (
    <p
      ref={ref}
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground leading-relaxed", className)}
      {...props}
    />
  );
});
CardDescription.displayName = "CardDescription";

export interface CardActionProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
}

export const CardAction = forwardRef<HTMLDivElement, CardActionProps>(
  ({ className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        data-slot="card-action"
        className={cn("self-start justify-self-end", className)}
        {...props}
      />
    );
  },
);
CardAction.displayName = "CardAction";

export interface CardContentProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
}

export const CardContent = forwardRef<HTMLDivElement, CardContentProps>(
  ({ className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        data-slot="card-content"
        className={cn("pt-0", className)}
        {...props}
      />
    );
  },
);
CardContent.displayName = "CardContent";

export interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
}

export const CardFooter = forwardRef<HTMLDivElement, CardFooterProps>(
  ({ className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        data-slot="card-footer"
        className={cn("flex items-center pt-2", className)}
        {...props}
      />
    );
  },
);
CardFooter.displayName = "CardFooter";
