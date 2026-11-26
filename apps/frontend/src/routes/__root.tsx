import {
  Outlet,
  createRootRoute,
  HeadContent,
  Scripts,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { Provider as JotaiProvider, getDefaultStore } from 'jotai'
import { queryClient } from '@/lib/query-client'
import { NotFound } from '@/components/NotFound'
import { ThemeProvider } from '@/context/theme-context'
import { AuthProvider } from '@/context/auth-context'
import { TeamProvider } from '@/context/team-context'
import { AppShell } from '@/components/layout/app-shell'
import { Toaster } from '@/components/shared'
import appCss from '../index.css?url'
import setupLocatorUI from '@locator/runtime'
import '@/lib/scrollbar'

if (typeof window !== 'undefined' && import.meta.env.DEV) {
  setupLocatorUI()
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Roosterly – Workforce Scheduling & Shift Management',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFound,
})

function RootComponent() {
  return (
    <RootDocument>
      <JotaiProvider store={getDefaultStore()}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <AuthProvider>
              <TeamProvider>
                <AppShell>
                  <Outlet />
                </AppShell>
                <Toaster richColors position="top-right" />
              </TeamProvider>
            </AuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </JotaiProvider>
    </RootDocument>
  )
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased font-sans">
        {children}
        <Scripts />
      </body>
    </html>
  )
}
