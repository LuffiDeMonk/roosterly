import React, { useState, useEffect } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { UserNav } from './user-nav';
import { NotificationBell } from './notification-bell';
import { ThemeToggle } from './theme-toggle';
import { useAuth } from '@/context/auth-context';
import { useTeam } from '@/context/team-context';
import { Sparkles, Menu, X } from 'lucide-react';
import { Button } from '@/components/shared';
import { cn } from '@/lib/utils';

export const AppHeader: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { isSupervisor } = useTeam();
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [currentPath]);

  // Close mobile menu on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Prevent background scrolling when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  // Standard nav items without icons
  const navItems = [
    { label: 'Weekly Roster', href: '/roster' },
    { label: 'Shift Swaps', href: '/swaps' },
    { label: 'Leave & Availability', href: '/leaves' },
    ...(isSupervisor ? [{ label: 'In-Charge Oversight', href: '/incharge' }] : []),
    { label: 'Ward Staff', href: '/team' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60 transition-all">
      <div className="max-w-7xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Logo */}
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-semibold text-sm tracking-tight text-foreground transition-opacity hover:opacity-90"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <span className="font-bold text-base tracking-tight bg-gradient-to-r from-foreground via-foreground to-foreground/75 bg-clip-text">
              Roosterly
            </span>
          </Link>
        </div>

        {/* Center: Standard Navigation Links (Desktop, no icons) */}
        {isAuthenticated && (
          <nav className="hidden md:flex items-center gap-1 lg:gap-1.5" aria-label="Main Navigation">
            {navItems.map((item) => {
              const isActive = currentPath === item.href || currentPath.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={cn(
                    'px-3.5 py-2 rounded-lg text-sm font-medium transition-all duration-150 select-none',
                    isActive
                      ? 'bg-secondary text-foreground font-semibold shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        {/* Right: Actions & User Navigation */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <NotificationBell />
          <UserNav />

          {/* Mobile Menu Hamburger Button */}
          {isAuthenticated && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="md:hidden text-muted-foreground hover:text-foreground"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Mobile Navigation Dropdown Panel & Backdrop */}
      {isAuthenticated && isMobileMenuOpen && (
        <>
          {/* Overlay backdrop */}
          <div
            className="fixed inset-0 top-16 z-30 bg-black/40 backdrop-blur-xs md:hidden animate-in fade-in-0 duration-200"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Slide-down mobile panel */}
          <div className="fixed inset-x-0 top-16 z-40 md:hidden border-b border-border/80 bg-background/95 backdrop-blur-2xl px-4 py-4 shadow-2xl animate-in slide-in-from-top-2 fade-in-0 duration-200 max-h-[calc(100dvh-4rem)] overflow-y-auto">
            {/* Nav links (standard clean text links, no icons) */}
            <nav className="space-y-1" aria-label="Mobile Navigation">
              {navItems.map((item) => {
                const isActive = currentPath === item.href || currentPath.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-primary/10 text-primary font-semibold dark:bg-primary/15'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                    )}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="h-2 w-2 rounded-full bg-primary" />
                    )}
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
