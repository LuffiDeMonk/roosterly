import { forwardRef, type HTMLAttributes, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const inputGroupVariants = cva(
  "group/input-group relative flex has-[textarea]:h-auto w-full min-w-0 items-center overflow-hidden rounded-[var(--radius-input)] border border-input bg-card text-foreground shadow-[0_1px_2px_rgba(14,27,38,0.03)] transition-colors duration-150 hover:border-brand/50 outline-2 outline-transparent outline-offset-[-3px] has-[:focus-visible]:outline-focus has-[:focus-visible]:border-focus",
  {
    variants: {
      size: {
        default: "h-11 rounded-[var(--radius-input)] text-sm",
        sm: "h-9 rounded-[var(--radius-input)] text-xs",
        lg: "h-12 rounded-[var(--radius-input)] text-base",
      },
    },
    defaultVariants: {
      size: "default",
    },
  }
);

export interface InputGroupProps
  extends HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof inputGroupVariants> {}

export const InputGroup = forwardRef<HTMLDivElement, InputGroupProps>(
  ({ className, size = "default", ...props }, ref) => (
    <div
      ref={ref}
      data-slot="input-group"
      className={cn(inputGroupVariants({ size }), className)}
      {...props}
    />
  )
);
InputGroup.displayName = "InputGroup";

export const inputGroupAddonVariants = cva(
  "flex h-auto items-center justify-center px-3 text-muted-foreground select-none [&>svg]:size-4",
  {
    variants: {
      align: {
        "inline-start": "order-first",
        "inline-end": "order-last",
      },
    },
    defaultVariants: {
      align: "inline-start",
    },
  }
);

export const InputGroupAddon = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement> & VariantProps<typeof inputGroupAddonVariants>
>(({ className, align = "inline-start", ...props }, ref) => (
  <div
    ref={ref}
    data-slot="input-group-addon"
    className={cn(inputGroupAddonVariants({ align }), className)}
    {...props}
  />
));
InputGroupAddon.displayName = "InputGroupAddon";

export const InputGroupInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      data-slot="input-group-control"
      className={cn(
        "flex h-full w-full min-w-0 rounded-[inherit] border-0 border-none bg-transparent px-3.5 py-0 text-inherit placeholder:text-muted-foreground/60 shadow-none outline-none focus:border-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
);
InputGroupInput.displayName = "InputGroupInput";

export const InputGroupTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      data-slot="input-group-control"
      className={cn(
        "flex min-h-[90px] w-full min-w-0 resize-y rounded-[inherit] border-0 border-none bg-transparent px-3.5 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 shadow-none outline-none focus:border-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
);
InputGroupTextarea.displayName = "InputGroupTextarea";
