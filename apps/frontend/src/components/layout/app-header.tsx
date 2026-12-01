import React, { useState, useEffect } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { UserNav } from "./user-nav";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "./theme-toggle";
import { RoosterlyMark } from "./roosterly-mark";
import { useAuth } from "@/context/auth-context";
import { useTeam } from "@/context/team-context";
import { useSwapsQuery } from "@/hooks/queries/use-swaps";
import { filterSwapOffersAndNotices } from "@/lib/swap-utils";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/shared";
import { cn } from "@/lib/utils";

export const AppHeader: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const { currentTeam, isSupervisor } = useTeam();
  const { data: teamSwaps = [] } = useSwapsQuery(
    isAuthenticated ? currentTeam?._id : undefined,
  );
  const offersCount = isAuthenticated
    ? filterSwapOffersAndNotices(teamSwaps, user?._id).length
    : 0;
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [currentPath]);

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
    { label: "Weekly Roster", href: "/roster", badgeCount: 0 },
    { label: "Shift Swaps", href: "/swaps", badgeCount: offersCount },
    { label: "Leave & Availability", href: "/leaves", badgeCount: 0 },
    ...(isSupervisor
      ? [{ label: "In-Charge Oversight", href: "/incharge", badgeCount: 0 }]
      : []),
    { label: "Ward Staff", href: "/team", badgeCount: 0 },
  ];

  const isPublicLanding = !isAuthenticated && currentPath === "/";

  if (!isAuthenticated) {
    return (
      <header
        className={cn(
          "z-[300] w-full print:hidden",
          isPublicLanding
            ? "sticky top-0 pt-3 px-4 sm:px-8 lg:px-16 pointer-events-none"
            : "sticky top-0 border-t-2 border-t-brand border-b border-border bg-cotton/92 backdrop-blur-md",
        )}
      >
        <div
          className={cn(
            "mx-auto flex h-14 items-center justify-between gap-4",
            isPublicLanding
              ? "max-w-[1312px] px-4 sm:px-5 rounded-[var(--radius-card)] bg-cotton/92 backdrop-blur-md border border-brand/15 shadow-[var(--cast-stock)] pointer-events-auto"
              : "max-w-[1440px] px-4 sm:px-8 lg:px-16",
          )}
        >
          <Link
            to="/"
            aria-label="Roosterly home"
            className="inline-flex items-center gap-2.5 text-foreground whitespace-nowrap shrink-0"
          >
            <RoosterlyMark className="h-6 w-6 text-brand" />
            <span className="font-semibold text-base tracking-tight text-foreground">
              Roosterly
            </span>
          </Link>

          {isPublicLanding && (
            <nav
              aria-label="Page sections"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-2"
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

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            <UserNav />
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-[300] w-full border-t-2 border-t-brand border-b border-border bg-cotton/92 backdrop-blur-md transition-colors print:hidden shadow-[0_1px_0_rgba(14,48,66,0.04)]">
      <div className="max-w-[1440px] mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8 gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/"
            aria-label="Roosterly home"
            className="flex items-center gap-2.5 font-semibold text-sm tracking-tight text-foreground transition-opacity hover:opacity-85 whitespace-nowrap"
          >
            <RoosterlyMark className="h-6 w-6 text-brand" />
            <span className="font-semibold text-base tracking-tight text-foreground">
              Roosterly
            </span>
          </Link>
        </div>

        <nav
          className="hidden md:flex items-center gap-1 lg:gap-1.5"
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
                  "inline-flex items-center gap-1.5 px-3 py-2 rounded-[var(--radius-input)] border text-sm font-medium transition-colors duration-150 select-none whitespace-nowrap",
                  isActive
                    ? "bg-brand-soft border-brand/20 text-brand font-semibold"
                    : "border-transparent text-muted-foreground hover:text-brand hover:bg-brand-surface",
                )}
              >
                <span>{item.label}</span>
                {item.badgeCount > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-signal px-1.5 text-[11px] font-semibold text-signal-ink fig">
                    {item.badgeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <ThemeToggle />
          <NotificationBell />
          <UserNav />

          <Button
            variant="ghost"
            size="icon-sm"
            className="md:hidden text-muted-foreground hover:text-foreground"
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
        </div>
      </div>

      {isMobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 top-16 z-[250] bg-ink/40 md:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />

          <div className="fixed inset-x-0 top-16 z-[300] md:hidden border-b border-border bg-paper px-4 py-4 max-h-[calc(100dvh-4rem)] overflow-y-auto">
            <nav className="space-y-1" aria-label="Mobile Navigation">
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
                    <span className="flex items-center gap-2">
                      <span>{item.label}</span>
                      {item.badgeCount > 0 && (
                        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-signal px-1.5 text-[11px] font-semibold text-signal-ink fig">
                          {item.badgeCount}
                        </span>
                      )}
                    </span>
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
