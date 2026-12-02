import {
  Outlet,
  createRootRoute,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { Provider as JotaiProvider, getDefaultStore } from "jotai";
import { queryClient } from "@/lib/query-client";
import { NotFound } from "@/components/NotFound";
import { ThemeProvider } from "@/context/theme-context";
import { AuthProvider } from "@/context/auth-context";
import { TeamProvider } from "@/context/team-context";
import { GuideProvider } from "@/context/guide-context";
import { AppShell } from "@/components/layout/app-shell";
import { GuideHubModal, GuideSpotlightTour } from "@/components/guide";
import { Toaster, Spinner } from "@/components/shared";
import appCss from "../index.css?url";
import setupLocatorUI from "@locator/runtime";
import "@/lib/scrollbar";

if (typeof window !== "undefined" && import.meta.env.DEV) {
  setupLocatorUI();
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        name: "color-scheme",
        content: "light dark",
      },
      {
        title: "Roosterly: Clinical Workforce Scheduling and Shift Management",
      },
      {
        name: "description",
        content:
          "Monday-anchored seven-day ward rosters, peer shift swaps, and in-charge coverage oversight for clinical teams.",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600,700&display=swap",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  ssr: false,
  shellComponent: RootDocument,
  pendingComponent: RootPending,
  component: RootComponent,
  notFoundComponent: NotFound,
});

function RootPending() {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-background text-foreground">
      <Spinner size="lg" className="text-primary" />
    </div>
  );
}

function RootComponent() {
  return (
    <JotaiProvider store={getDefaultStore()}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <TeamProvider>
              <GuideProvider>
                <AppShell>
                  <Outlet />
                </AppShell>
                <GuideHubModal />
                <GuideSpotlightTour />
                <Toaster richColors closeButton position="top-right" />
              </GuideProvider>
            </TeamProvider>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </JotaiProvider>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh bg-background text-foreground antialiased font-sans">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[500] focus:px-4 focus:py-2 focus:rounded-md focus:bg-board focus:text-board-type focus:outline-2 focus:outline-focus"
        >
          Skip to content
        </a>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
