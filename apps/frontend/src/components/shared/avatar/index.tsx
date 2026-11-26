import {
  forwardRef,
  type ComponentRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cn } from "@/lib/utils";

export const AvatarImage = forwardRef<
  ComponentRef<typeof AvatarPrimitive.Image>,
  ComponentPropsWithoutRef<typeof AvatarPrimitive.Image>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Image
    ref={ref}
    data-slot="avatar-image"
    className={cn("aspect-square h-full w-full object-cover", className)}
    {...props}
  />
));
AvatarImage.displayName = AvatarPrimitive.Image.displayName;

export const AvatarFallback = forwardRef<
  ComponentRef<typeof AvatarPrimitive.Fallback>,
  ComponentPropsWithoutRef<typeof AvatarPrimitive.Fallback>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Fallback
    ref={ref}
    data-slot="avatar-fallback"
    className={cn(
      "flex h-full w-full items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800 font-semibold text-xs text-foreground/80 select-none",
      className
    )}
    {...props}
  />
));
AvatarFallback.displayName = AvatarPrimitive.Fallback.displayName;

export function getInitials(name?: string | null): string {
  if (!name || typeof name !== "string") return "";
  const trimmed = name.trim();
  if (!trimmed) return "";

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";

  if (words.length === 1) {
    return words[0].slice(0, Math.min(2, words[0].length)).toUpperCase();
  }

  const firstInitial = words[0][0] || "";
  const lastInitial = words[words.length - 1][0] || "";
  return `${firstInitial}${lastInitial}`.toUpperCase();
}

export interface AvatarProps
  extends ComponentPropsWithoutRef<typeof AvatarPrimitive.Root> {
  name?: string | null;
  imageUrl?: string | null;
  src?: string | null;
  alt?: string;
  fallback?: ReactNode;
  fallbackClassName?: string;
  size?: "xs" | "sm" | "default" | "lg" | "xl";
  shape?: "circle" | "squircle";
}

export const Avatar = forwardRef<
  ComponentRef<typeof AvatarPrimitive.Root>,
  AvatarProps
>(
  (
    {
      name,
      imageUrl,
      src,
      alt,
      fallback,
      fallbackClassName,
      className,
      size = "default",
      shape = "circle",
      children,
      ...props
    },
    ref
  ) => {
    const effectiveSrc = imageUrl ?? src;
    const initials = getInitials(name);

    const sizeClasses = {
      xs: "size-6 text-[10px]",
      sm: "size-8 text-xs",
      default: "size-10 text-sm",
      lg: "size-12 text-base",
      xl: "size-16 text-xl",
    };

    const shapeClasses = {
      circle: "rounded-full [&_*]:rounded-full",
      squircle: "rounded-2xl [&_*]:rounded-2xl",
    };

    if (children) {
      return (
        <AvatarPrimitive.Root
          ref={ref}
          data-slot="avatar"
          className={cn(
            "relative flex shrink-0 overflow-hidden ring-1 ring-black/[0.08] dark:ring-white/[0.12] transition-transform",
            sizeClasses[size],
            shapeClasses[shape],
            className
          )}
          {...props}
        >
          {children}
        </AvatarPrimitive.Root>
      );
    }

    return (
      <AvatarPrimitive.Root
        ref={ref}
        data-slot="avatar"
        className={cn(
          "relative flex shrink-0 overflow-hidden ring-1 ring-black/[0.08] dark:ring-white/[0.12] transition-transform",
          sizeClasses[size],
          shapeClasses[shape],
          className
        )}
        {...props}
      >
        {effectiveSrc && (
          <AvatarImage src={effectiveSrc} alt={alt || name || "Avatar"} />
        )}
        <AvatarFallback className={fallbackClassName}>
          {fallback || initials || "?"}
        </AvatarFallback>
      </AvatarPrimitive.Root>
    );
  }
);
Avatar.displayName = "Avatar";
