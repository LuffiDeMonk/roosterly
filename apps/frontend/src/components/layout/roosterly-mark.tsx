import React from "react";
import { cn } from "@/lib/utils";

interface RoosterlyMarkProps {
  className?: string;
  accentColor?: string;
}

export const RoosterlyMark: React.FC<RoosterlyMarkProps> = ({
  className,
  accentColor = "var(--signal)",
}) => (
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    fill="none"
    aria-hidden="true"
    className={cn("shrink-0", className)}
  >
    <rect
      x="2.5"
      y="3.5"
      width="19"
      height="17"
      rx="3"
      stroke="currentColor"
      strokeWidth="1.75"
    />
    <line
      x1="2.5"
      y1="9"
      x2="21.5"
      y2="9"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <line
      x1="9"
      y1="9"
      x2="9"
      y2="20.5"
      stroke="currentColor"
      strokeWidth="1.35"
    />
    <line
      x1="15.25"
      y1="9"
      x2="15.25"
      y2="20.5"
      stroke="currentColor"
      strokeWidth="1.35"
    />
    <rect
      x="10.75"
      y="11.25"
      width="2.75"
      height="2.75"
      rx="0.75"
      fill={accentColor}
    />
    <rect
      x="4.5"
      y="15.25"
      width="2.75"
      height="2.75"
      rx="0.75"
      fill="currentColor"
    />
    <rect
      x="16.75"
      y="15.25"
      width="2.75"
      height="2.75"
      rx="0.75"
      fill="currentColor"
    />
  </svg>
);
