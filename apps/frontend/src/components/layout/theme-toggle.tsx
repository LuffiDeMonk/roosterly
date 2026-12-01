import React from "react";
import { useTheme } from "@/context/theme-context";
import { Button } from "@/components/shared";
import { Moon, Sun } from "lucide-react";

export const ThemeToggle: React.FC = () => {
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
      className="relative h-9 w-9 rounded-[var(--radius-input)] text-ink-2 hover:text-foreground transition-colors"
      aria-label={label}
      aria-pressed={isDark}
      title={label}
    >
      {isDark ? (
        <Moon className="h-4 w-4 text-brand transition-transform duration-200" />
      ) : (
        <Sun className="h-4 w-4 text-brand transition-transform duration-200" />
      )}
    </Button>
  );
};
