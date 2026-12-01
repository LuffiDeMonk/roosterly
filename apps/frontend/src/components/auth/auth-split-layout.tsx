import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { RoosterlyMark } from "@/components/layout/roosterly-mark";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { cn } from "@/lib/utils";

export const AUTH_PILL_INPUT_CLASS =
  "h-11 rounded-full border-rule-2/80 bg-card hover:border-brand/55 [&>[data-slot=input-group-control]]:px-5";

export const AUTH_PILL_BUTTON_CLASS = "w-full h-11 rounded-full";

interface AuthSplitLayoutProps {
  title: string;
  subtitle: string;
  googleButton: ReactNode;
  footer: ReactNode;
  children: ReactNode;
  maxWidthClassName?: string;
}

/**
 * Full-viewport two-column authentication layout inspired by Watermelon UI Auth 07,
 * adapted to Roosterly's 60-30-10 clinical palette.
 */
export function AuthSplitLayout({
  title,
  subtitle,
  googleButton,
  footer,
  children,
  maxWidthClassName = "max-w-[420px]",
}: AuthSplitLayoutProps) {
  return (
    <div className="flex min-h-dvh w-full bg-card text-foreground antialiased">
      {/* Left Form Section */}
      <div className="flex w-full flex-col lg:w-1/2">
        {/* Top Bar Branding + Theme Switch */}
        <div className="flex items-center justify-between px-6 pt-5 sm:px-10 sm:pt-7">
          <Link
            to="/"
            aria-label="Roosterly home"
            className="inline-flex items-center gap-2.5 text-foreground hover:opacity-85 transition-opacity"
          >
            <RoosterlyMark className="h-6 w-6 text-brand" />
            <span className="text-base font-semibold tracking-tight">
              Roosterly
            </span>
          </Link>
          <ThemeToggle />
        </div>

        {/* Centered Form Column */}
        <div className="flex flex-1 items-center justify-center px-6 py-5 sm:px-10 sm:py-6">
          <div
            className={cn(
              "w-full motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 duration-300",
              maxWidthClassName,
            )}
          >
            <div className="mb-5 text-center">
              <h1 className="text-3xl sm:text-[2.125rem] font-semibold tracking-tight text-foreground leading-[1.15]">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {subtitle}
              </p>
            </div>

            <div className="mb-3.5">{googleButton}</div>

            <div className="relative my-4 flex items-center">
              <div className="grow border-t border-rule" />
              <span className="px-4 text-xs font-medium text-muted-foreground">
                or
              </span>
              <div className="grow border-t border-rule" />
            </div>

            {children}

            <div className="mt-4 text-center text-sm text-muted-foreground">
              {footer}
            </div>
          </div>
        </div>
      </div>

      {/* Right Full-Height Rounded Showcase Panel */}
      <div className="hidden lg:block lg:w-1/2">
        <div className="sticky top-0 h-dvh p-4">
          <div className="relative h-full w-full overflow-hidden rounded-[2rem] bg-brand-banner shadow-[var(--cast-stock)]">
            <img
              src="/auth-visual.jpg"
              alt="Stippled halftone morning cloudscape over an Aegean marine horizon"
              className="h-full w-full object-cover select-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
