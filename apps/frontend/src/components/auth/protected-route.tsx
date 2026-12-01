import React, { useEffect } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useAtomValue } from 'jotai';
import { useAuth } from '@/context/auth-context';
import { useTeam } from '@/context/team-context';
import { authInitializedAtom } from '@/store/auth-atoms';
import { teamInitializedAtom } from '@/store/team-atoms';
import { Spinner } from '@/components/shared';

interface ProtectedRouteProps {
  children: React.ReactNode;
  supervisorOnly?: boolean;
  loadingMessage?: string;
}

/**
 * Reactive client/SSR guard for protected routes.
 * Prevents rendering protected content when unauthenticated (including on SSR hydration,
 * 401 expiration, cross-tab logout, or explicit sign out) and redirects to /login.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  supervisorOnly = false,
  loadingMessage = 'Verifying session...',
}) => {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { isSupervisor, isLoading: teamLoading } = useTeam();
  const authInitialized = useAtomValue(authInitializedAtom);
  const teamInitialized = useAtomValue(teamInitializedAtom);
  const navigate = useNavigate();

  const isTeamContextSettling =
    supervisorOnly &&
    isAuthenticated &&
    (!authInitialized || !teamInitialized || teamLoading);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      void navigate({ to: '/login', replace: true });
      return;
    }
    if (supervisorOnly && !isTeamContextSettling && !isSupervisor) {
      void navigate({ to: '/roster', replace: true });
    }
  }, [
    authLoading,
    isAuthenticated,
    supervisorOnly,
    isTeamContextSettling,
    isSupervisor,
    navigate,
  ]);

  if (authLoading || isTeamContextSettling) {
    return (
      <div className="hm-container py-24 text-center flex flex-col items-center justify-center space-y-3">
        <Spinner size="lg" className="text-primary" />
        <p className="text-xs text-muted-foreground motion-safe:animate-pulse motion-reduce:animate-none">
          {loadingMessage.replace("...", "…")}
        </p>
      </div>
    );
  }

  if (!isAuthenticated || (supervisorOnly && !isSupervisor)) {
    return null;
  }

  return <>{children}</>;
};
