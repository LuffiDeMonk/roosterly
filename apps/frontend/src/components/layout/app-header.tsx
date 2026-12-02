import React, { useState, useEffect } from "react";
import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { UserNav } from "./user-nav";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "./theme-toggle";
import { RoosterlyMark } from "./roosterly-mark";
import { useAuth } from "@/context/auth-context";
import { useTeam } from "@/context/team-context";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/shared";
import { cn } from "@/lib/utils";

export const AppHeader: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { isSupervisor } = useTeam();
  const router = useRouter();
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    return router.subscribe("onResolved", () => {
      setIsMobileMenuOpen(false);
    });
  }, [router]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(min-width: 1024px)");
    const handleBreakpointChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsMobileMenuOpen(false);
      }
    };
    mq.addEventListener("change", handleBreakpointChange);
    return () => mq.removeEventListener("change", handleBreakpointChange);
  }, []);

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflowY = "hidden";
    } else {
      document.body.style.overflowY = "";
    }
    return () => {
      document.body.style.overflowY = "";
    };
  }, [isMobileMenuOpen]);

  const navItems = [
    { label: "Weekly Roster", href: "/roster" },
    { label: "Shift Swaps", href: "/swaps" },
    { label: "Leave & Availability", href: "/leaves" },
    ...(isSupervisor
      ? [{ label: "In-Charge Oversight", href: "/incharge" }]
      : []),
    { label: "Ward Staff", href: "/team" },
  ];

  const isPublicLanding = !isAuthenticated && currentPath === "/";

  const headerContent = (
    <>
      <Link
        to="/"
        aria-label="Roosterly home"
        className="inline-flex items-center gap-2 sm:gap-2.5 text-foreground whitespace-nowrap shrink-0"
      >
        <RoosterlyMark className="h-5 w-5 sm:h-6 sm:w-6 text-brand shrink-0" />
        <span className="font-semibold text-[15px] sm:text-base tracking-tight text-foreground">
          Roosterly
        </span>
      </Link>

      {isPublicLanding && (
        <nav
          aria-label="Page sections"
          className="hidden md:flex items-center gap-4 lg:gap-6 text-[13px] lg:text-sm font-medium text-ink-2"
        >
          <a
            href="#workflow"
            className="whitespace-nowrap hover:text-brand transition-colors"
          >
            Shift workflow
          </a>
          <a
            href="#capabilities"
            className="whitespace-nowrap hover:text-brand transition-colors"
          >
            Capabilities
          </a>
          <a
            href="#coverage"
            className="whitespace-nowrap hover:text-brand transition-colors"
          >
            Sample ledger
          </a>
        </nav>
      )}

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <ThemeToggle />
        <UserNav />
      </div>
    </>
  );

  if (!isAuthenticated) {
    return (
      <header
        className={cn(
          "sticky top-0 z-[300] w-full print:hidden",
          isPublicLanding
            ? "pt-2.5 sm:pt-3 pointer-events-none"
            : "border-t-2 border-t-brand border-b border-border bg-cotton/92 backdrop-blur-md",
        )}
      >
        {isPublicLanding ? (
          <div className="hm-container">
            <div className="flex h-14 items-center justify-between gap-1.5 sm:gap-4 px-2 sm:px-5 rounded-[var(--radius-card)] bg-cotton/92 backdrop-blur-md border border-brand/15 shadow-[var(--cast-stock)] pointer-events-auto">
              {headerContent}
            </div>
          </div>
        ) : (
          <div className="hm-container flex h-14 items-center justify-between gap-1.5 sm:gap-4">
            {headerContent}
          </div>
        )}
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-[300] w-full border-t-2 border-t-brand border-b border-border bg-cotton/92 backdrop-blur-md transition-colors print:hidden shadow-[0_1px_0_rgba(14,48,66,0.04)]">
      <div className="hm-container flex h-16 items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <Button
            variant="ghost"
            size="icon-sm"
            className="lg:hidden text-muted-foreground hover:text-foreground"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>
          <Link
            to="/"
            aria-label="Roosterly home"
            className="flex items-center gap-2 sm:gap-2.5 font-semibold text-sm tracking-tight text-foreground transition-opacity hover:opacity-85 whitespace-nowrap"
          >
            <RoosterlyMark className="h-5 w-5 sm:h-6 sm:w-6 text-brand shrink-0" />
            <span className="font-semibold text-[15px] sm:text-base tracking-tight text-foreground">
              Roosterly
            </span>
          </Link>
        </div>

        <nav
          data-tour="main-nav"
          className="hidden lg:flex items-center gap-1 xl:gap-1.5 min-w-0"
          aria-label="Main Navigation"
        >
          {navItems.map((item) => {
            const isActive =
              currentPath === item.href ||
              currentPath.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2 xl:px-3 py-2 rounded-[var(--radius-input)] border text-[13px] xl:text-sm font-medium transition-colors duration-150 select-none whitespace-nowrap",
                  isActive
                    ? "bg-brand-soft border-brand/20 text-brand font-semibold"
                    : "border-transparent text-muted-foreground hover:text-brand hover:bg-brand-surface",
                )}
              >
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <ThemeToggle />
          <div data-tour="notifications-trigger">
            <NotificationBell />
          </div>
          <div data-tour="user-nav-trigger">
            <UserNav />
          </div>
        </div>
      </div>

      {isMobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 top-[67px] z-[250] bg-ink/40 lg:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />

          <div className="fixed inset-x-0 top-[67px] z-[300] lg:hidden border-b border-border bg-paper max-h-[calc(100dvh-67px)] overflow-y-auto shadow-[var(--shadow-popover)]">
            <nav className="hm-container py-4 space-y-1" aria-label="Mobile Navigation">
              {navItems.map((item) => {
                const isActive =
                  currentPath === item.href ||
                  currentPath.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center justify-between px-3.5 py-2.5 rounded-[var(--radius-input)] border text-sm font-medium transition-colors whitespace-nowrap",
                      isActive
                        ? "bg-brand-soft border-brand/20 text-brand font-semibold"
                        : "border-transparent text-muted-foreground hover:text-brand hover:bg-brand-surface",
                    )}
                  >
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </>
      )}
    </header>
  );
};
