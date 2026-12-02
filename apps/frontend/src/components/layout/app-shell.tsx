import React, { useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { AppHeader } from "./app-header";
import { AppFooter } from "./app-footer";
import { useAuth } from "@/context/auth-context";
import { useTeam } from "@/context/team-context";
import { Button, Card, CardContent } from "@/components/shared";
import { JoinTeamDialog } from "./join-team-dialog";
import { CreateTeamDialog } from "./create-team-dialog";
import { Hospital, Plus, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { teams, isLoading: teamLoading } = useTeam();
  const [showJoin, setShowJoin] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;

  const isPublicLanding = !isAuthenticated && currentPath === "/";
  const isAuthRoute = currentPath === "/login" || currentPath === "/register";
  const hasNoTeams =
    isAuthenticated && !authLoading && !teamLoading && teams.length === 0;

  if (isAuthRoute) {
    return (
      <div className="min-h-dvh flex flex-col overflow-x-clip bg-card text-foreground antialiased print:min-h-0 print:bg-paper print:text-ink">
        <main id="main-content" className="flex-1 flex flex-col">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col overflow-x-clip bg-background text-foreground antialiased print:min-h-0 print:bg-paper print:text-ink">
      <AppHeader />

      {hasNoTeams && (
        <div className="hm-container pt-6 print:hidden" data-tour="no-ward-banner">
          <Card className="border border-brand/25 bg-brand-surface">
            <CardContent className="py-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-[var(--radius-input)] bg-brand-soft text-brand shrink-0">
                  <Hospital className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-foreground">
                    You haven’t joined a clinical ward or department yet
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Join with a six-character code from your supervisor, or
                    create a new ward team to begin scheduling.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowJoin(true)}
                  className="gap-1.5 text-xs"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Join with Code
                </Button>
                <Button
                  size="sm"
                  variant="accent"
                  onClick={() => setShowCreate(true)}
                  className="gap-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create Ward
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <main
        id="main-content"
        className={cn(
          "flex-1 print:pb-0",
          isPublicLanding ? "pb-0" : "pb-12",
        )}
      >
        {children}
      </main>

      <AppFooter />

      <JoinTeamDialog open={showJoin} onOpenChange={setShowJoin} />
      <CreateTeamDialog open={showCreate} onOpenChange={setShowCreate} />
    </div>
  );
};
