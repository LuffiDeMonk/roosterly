import React from "react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/context/auth-context";
import { RoosterlyMark } from "./roosterly-mark";

const AUTH_FOOTER_LINKS = [
  { label: "Roster", to: "/roster" },
  { label: "Swaps", to: "/swaps" },
  { label: "Leave", to: "/leaves" },
  { label: "Staff", to: "/team" },
] as const;

const GUEST_FOOTER_LINKS = [
  { label: "Sign in", to: "/login" },
  { label: "Create account", to: "/register" },
] as const;

export const AppFooter: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const links = isAuthenticated ? AUTH_FOOTER_LINKS : GUEST_FOOTER_LINKS;

  return (
    <footer className="mt-auto border-t border-brand/25 bg-footer-bg text-footer-ink print:hidden">
      <div className="hm-container py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-footer-ink hover:opacity-90 transition-opacity"
          >
            <RoosterlyMark className="h-4.5 w-4.5" accentColor="#F26B4E" />
            <span className="font-semibold text-sm tracking-tight">
              Roosterly
            </span>
          </Link>
          <span className="text-white/25 hidden sm:inline" aria-hidden="true">
            •
          </span>
          <span className="text-xs text-footer-muted">
            Clinical ward scheduling &amp; shift swaps
          </span>
        </div>

        <nav
          aria-label="Footer Navigation"
          className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-footer-muted"
        >
          {links.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="hover:text-footer-ink transition-colors whitespace-nowrap"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
};
