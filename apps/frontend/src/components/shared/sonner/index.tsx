import { Toaster as Sonner, toast } from "sonner";
import type { ComponentProps } from "react";
import { X } from "lucide-react";
import { useTheme } from "@/context/theme-context";

type ToasterProps = ComponentProps<typeof Sonner>;

export function Toaster({
  closeButton = true,
  theme,
  icons,
  toastOptions,
  ...props
}: ToasterProps) {
  const { theme: activeTheme } = useTheme();

  return (
    <Sonner
      className="toaster group print:hidden"
      theme={theme ?? activeTheme}
      closeButton={closeButton}
      icons={{
        close: <X className="size-3.5" aria-hidden="true" />,
        ...icons,
      }}
      toastOptions={{
        ...toastOptions,
        classNames: {
          toast:
            "group toast group-[.toaster]:!pr-10 group-[.toaster]:rounded-[var(--radius-card)] group-[.toaster]:border group-[.toaster]:border-rule group-[.toaster]:bg-cotton group-[.toaster]:text-foreground group-[.toaster]:shadow-[var(--shadow-popover)] group-[.toaster]:font-sans",
          description: "group-[.toast]:text-ink-muted group-[.toast]:text-xs",
          actionButton:
            "group-[.toast]:rounded-[var(--radius-input)] group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:font-medium",
          cancelButton:
            "group-[.toast]:rounded-[var(--radius-input)] group-[.toast]:bg-paper-2 group-[.toast]:text-ink-muted",
          closeButton:
            "group-[.toaster]:!left-auto group-[.toaster]:!right-3 group-[.toaster]:!top-1/2 group-[.toaster]:!transform-none group-[.toaster]:!-translate-y-1/2 group-[.toaster]:!size-6 group-[.toaster]:!rounded-[var(--radius-input)] group-[.toaster]:!border-0 group-[.toaster]:!bg-transparent group-[.toaster]:!text-current group-[.toaster]:opacity-70 hover:group-[.toaster]:opacity-100 hover:group-[.toaster]:!bg-paper-2 group-[.toaster]:transition-[opacity,background-color]",
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
  );
}

export { toast };
