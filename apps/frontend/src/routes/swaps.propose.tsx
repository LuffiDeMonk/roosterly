import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useAuth } from '@/context/auth-context';
import { useTeam } from '@/context/team-context';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { requireAuth } from '@/lib/auth-guard';
import { SwapProposeForm } from '@/components/swaps/swap-propose-form';
import {
  Button,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Spinner,
} from '@/components/shared';
import { ArrowLeft, Hospital, Repeat } from 'lucide-react';

export const Route = createFileRoute('/swaps/propose')({
  validateSearch: (search: Record<string, unknown>): { shiftId?: string } =>
    typeof search.shiftId === 'string' && search.shiftId.trim()
      ? { shiftId: search.shiftId }
      : {},
  beforeLoad: ({ location }) => {
    requireAuth(location.href);
  },
  component: ProtectedSwapProposeRoute,
});

function ProtectedSwapProposeRoute() {
  return (
    <ProtectedRoute loadingMessage="Loading swap proposal page…">
      <SwapProposePage />
    </ProtectedRoute>
  );
}

export function SwapProposePage() {
  const { isLoading: authLoading } = useAuth();
  const { currentTeam, isLoading: teamLoading } = useTeam();
  const navigate = useNavigate();
  const { shiftId } = Route.useSearch();

  if (authLoading || (teamLoading && !currentTeam)) {
    return (
      <div className="hm-container py-24 text-center flex flex-col items-center justify-center space-y-3">
        <Spinner size="lg" className="text-primary" />
        <p className="text-xs text-ink-muted">
          Loading shift swap composer…
        </p>
      </div>
    );
  }

  if (!currentTeam) {
    return (
      <div className="hm-container py-12 text-center">
        <div className="p-8 border border-dashed rounded-[var(--radius-card)] bg-card">
          <Repeat className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <h2 className="text-base font-semibold">No Ward Selected</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Please select a clinical ward before proposing a shift swap.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="hm-container py-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2.5">
              <span className="p-1.5 rounded-[var(--radius-input)] bg-brand-soft text-brand">
                <Repeat className="h-4.5 w-4.5" />
              </span>
              <span>Propose Shift Swap</span>
            </h1>
            <Badge variant="brand" className="text-[11px] gap-1">
              <Hospital className="h-3 w-3" />
              {currentTeam.name}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Offer a future shift from a published roster (next 28 days) to your ward or directly to a colleague.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/swaps">
            <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Shift Swaps</span>
            </Button>
          </Link>
        </div>
      </div>

      <Card className="border border-border/80 shadow-2xs">
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Swap Request Details</CardTitle>
          <CardDescription className="text-xs">
            Direct swaps trade two upcoming shifts on the same day 1-to-1. Team notices allow either cover-only or a same-day shift trade.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SwapProposeForm
            initialAssignmentId={shiftId}
            onCancel={() => void navigate({ to: '/swaps' })}
            onSuccess={() => void navigate({ to: '/swaps' })}
          />
        </CardContent>
      </Card>
    </div>
  );
}
