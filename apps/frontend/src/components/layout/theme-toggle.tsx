import React from "react";
import { useTheme } from "@/context/theme-context";
import { Button } from "@/components/shared";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  className?: string;
  iconClassName?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  className,
  iconClassName,
}) => {
  const { setTheme, resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const nextTheme = isDark ? "light" : "dark";
  const label = isDark ? "Switch to light theme" : "Switch to dark theme";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={() => setTheme(nextTheme)}
      className={cn(
        "relative h-8 w-8 sm:h-9 sm:w-9 rounded-[var(--radius-input)] text-ink-2 hover:text-foreground transition-colors",
        className,
      )}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
    >
      {isDark ? (
        <Moon
          className={cn(
            "h-4 w-4 text-brand transition-transform duration-200",
            iconClassName,
          )}
        />
      ) : (
        <Sun
          className={cn(
            "h-4 w-4 text-brand transition-transform duration-200",
            iconClassName,
          )}
        />
      )}
    </Button>
  );
};
