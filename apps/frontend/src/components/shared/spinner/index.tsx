import { type HTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SpinnerProps extends HTMLAttributes<HTMLSpanElement> {
  size?: "xs" | "sm" | "default" | "lg" | "xl";
}

export function Spinner({ className, size = "default", ...props }: SpinnerProps) {
  const sizeClasses = {
    xs: "size-3",
    sm: "size-4",
    default: "size-5",
    lg: "size-6",
    xl: "size-8",
  };

  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn("inline-flex items-center justify-center text-muted-foreground", className)}
      {...props}
    >
      <Loader2 className={cn("animate-spin motion-reduce:animate-[spin_4s_linear_infinite]", sizeClasses[size])} />
    </span>
  );
}
