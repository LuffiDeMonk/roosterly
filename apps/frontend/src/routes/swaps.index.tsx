import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useAuth } from '@/context/auth-context';
import { useTeam } from '@/context/team-context';
import {
  useSwapsQuery,
  useSwapDetailQuery,
  useClaimSwapMutation,
  useDeclineSwapMutation,
  useReviewSwapMutation,
  useCancelSwapMutation,
} from '@/hooks/queries/use-swaps';
import { ClaimSwapDialog } from '@/components/swaps/claim-swap-dialog';
import { RejectSwapDialog } from '@/components/swaps/reject-swap-dialog';
import { SwapDetailDialog } from '@/components/swaps/swap-detail-dialog';
import {
  Button,
  Badge,
  Card,
  CardContent,
  Tabs,
  Tooltip,
  Spinner,
} from '@/components/shared';
import { cn } from '@/lib/utils';
import {
  filterApprovalQueueSwaps,
  filterSwapOffersAndNotices,
  getShiftSummary,
  getSwapDisplaySides,
  getSwapParticipants,
  getSwapStatusMeta,
  SWAP_TRADE_PREFERENCE_LABELS,
} from '@/lib/swap-utils';
import {
  Repeat,
  CheckCircle2,
  XCircle,
  ArrowRightLeft,
  Radio,
  RefreshCw,
  Plus,
  Trash2,
  Eye,
} from 'lucide-react';
import type { SwapRequest } from '@/types';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { requireAuth } from '@/lib/auth-guard';

export const Route = createFileRoute('/swaps/')({
  validateSearch: (search: Record<string, unknown>): { swapId?: string } =>
    typeof search.swapId === 'string' && search.swapId.trim()
      ? { swapId: search.swapId }
      : {},
  beforeLoad: ({ location }) => {
    requireAuth(location.href);
  },
  component: ProtectedSwapsRoute,
});

function ProtectedSwapsRoute() {
  return (
    <ProtectedRoute loadingMessage="Loading shift swaps…">
      <SwapsPage />
    </ProtectedRoute>
  );
}

export function SwapsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { currentTeam, isSupervisor, isLoading: teamLoading } = useTeam();
  const navigate = useNavigate();
  const { swapId: deepLinkedSwapId } = Route.useSearch();

  const [activeTab, setActiveTab] = useState<'offers' | 'my' | 'review'>('offers');
  const [claimTargetSwap, setClaimTargetSwap] = useState<SwapRequest | null>(null);
  const [rejectTargetSwap, setRejectTargetSwap] = useState<SwapRequest | null>(null);
  const [selectedDetailSwapId, setSelectedDetailSwapId] = useState<string | null>(null);
  const detailSwapId = selectedDetailSwapId ?? deepLinkedSwapId ?? null;

  const {
    data: swaps = [],
    isLoading: loading,
    isFetching,
    refetch,
  } = useSwapsQuery(currentTeam?._id);

  const selectedSwapFromList = swaps.find((s) => s._id === detailSwapId) || null;
  const { data: fetchedDetailSwap } = useSwapDetailQuery(
    detailSwapId && !selectedSwapFromList ? detailSwapId : undefined
  );
  const activeDetailSwap = selectedSwapFromList || fetchedDetailSwap || null;

  const claimMutation = useClaimSwapMutation(currentTeam?._id);
  const declineMutation = useDeclineSwapMutation(currentTeam?._id);
  const reviewMutation = useReviewSwapMutation(currentTeam?._id);
  const cancelMutation = useCancelSwapMutation(currentTeam?._id);

  const handleAcceptDirect = (swapId: string) => {
    claimMutation.mutate({ swapId });
  };

  const handleDeclineDirect = (swapId: string) => {
    declineMutation.mutate(swapId);
  };

  const handleApprove = (swapId: string) => {
    reviewMutation.mutate({ swapId, action: 'APPROVE' });
  };

  const handleConfirmReject = async (remarks: string) => {
    if (!rejectTargetSwap) return;
    await reviewMutation.mutateAsync({
      swapId: rejectTargetSwap._id,
      action: 'REJECT',
      supervisorNote: remarks,
    });
    setRejectTargetSwap(null);
    if (detailSwapId === rejectTargetSwap._id) {
      setSelectedDetailSwapId(null);
      if (deepLinkedSwapId) {
        void navigate({ to: '/swaps', search: {}, replace: true });
      }
    }
  };

  const handleDetailOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setSelectedDetailSwapId(null);
      if (deepLinkedSwapId) {
        void navigate({ to: '/swaps', search: {}, replace: true });
      }
    }
  };

  if (authLoading || (teamLoading && !currentTeam)) {
    return (
      <div className="hm-container py-24 text-center flex flex-col items-center justify-center space-y-3">
        <Spinner size="lg" className="text-primary" />
        <p className="text-xs text-ink-muted">Loading shift swaps…</p>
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
            Please select a clinical ward to manage shift swaps.
          </p>
        </div>
      </div>
    );
  }

  const offersAndNotices = filterSwapOffersAndNotices(swaps, user?._id);

  const mySwaps = swaps.filter((s) => {
    const { reqId, targetId } = getSwapParticipants(s);
    return (
      (reqId && String(reqId) === String(user?._id)) ||
      (targetId && String(targetId) === String(user?._id))
    );
  });

  const approvalQueue = filterApprovalQueueSwaps(swaps);
  const pendingApprovalCount = approvalQueue.filter(
    (s) => s.status === 'PENDING_APPROVAL' || s.status === 'ACCEPTED'
  ).length;

  const renderStatusBadge = (status: string) => {
    const meta = getSwapStatusMeta(status);
    return (
      <Badge variant={meta.variant} className={cn('text-[11px]', meta.className)}>
        {meta.label}
      </Badge>
    );
  };

  const renderShiftSides = (s: SwapRequest) => {
    const sides = getSwapDisplaySides(s);
    const leftSummary = getShiftSummary(sides.requesterShift);
    const rightSummary = getShiftSummary(sides.counterpartShift);

    return (
      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-medium text-muted-foreground">
            {sides.isApprovedFlipped ? `${sides.requesterLabel} now:` : `${sides.requesterLabel}:`}
          </span>
          {leftSummary ? (
            <>
              <span className="text-[11px] font-semibold text-foreground">
                {leftSummary.dateLabel}
              </span>
              {leftSummary.shift && (
                <Badge
                  variant="secondary"
                  className="text-[11px]"
                  style={{
                    backgroundColor: leftSummary.shift.colorBg || 'var(--shift-default-bg)',
                    color: leftSummary.shift.colorText || 'var(--shift-default-fg)',
                  }}
                >
                  {leftSummary.shift.shortCode} · {leftSummary.timeRange12Hr}
                </Badge>
              )}
            </>
          ) : (
            <span className="text-[11px] text-muted-foreground italic">
              {sides.requesterEmptyText}
            </span>
          )}
        </div>

        {(s.type === 'DIRECT' || sides.counterpartShift || sides.isApprovedFlipped) && (
          <>
            <ArrowRightLeft className="h-3 w-3 text-muted-foreground shrink-0" />
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-medium text-muted-foreground">
                {sides.isApprovedFlipped
                  ? `${sides.counterpartLabel} now:`
                  : `${sides.counterpartLabel}:`}
              </span>
              {rightSummary ? (
                <>
                  <span className="text-[11px] font-semibold text-foreground">
                    {rightSummary.dateLabel}
                  </span>
                  {rightSummary.shift && (
                    <Badge
                      variant="secondary"
                      className="text-[11px]"
                      style={{
                        backgroundColor: rightSummary.shift.colorBg || 'var(--shift-alt-bg)',
                        color: rightSummary.shift.colorText || 'var(--shift-alt-fg)',
                      }}
                    >
                      {rightSummary.shift.shortCode} · {rightSummary.timeRange12Hr}
                    </Badge>
                  )}
                </>
              ) : (
                <span className="text-[11px] text-muted-foreground italic">
                  {sides.counterpartEmptyText}
                </span>
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="hm-container py-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2.5">
            <span className="p-1.5 rounded-[var(--radius-input)] bg-brand-soft text-brand">
              <Repeat className="h-4.5 w-4.5" />
            </span>
            <span>Shift Swaps & Coverage</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Direct teammate trades and team notices across published rosters (next 28 days)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/swaps/propose" data-tour="swaps-propose-btn">
            <Button size="sm" variant="accent" className="h-9 text-xs gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              <span>Propose Swap</span>
            </Button>
          </Link>

          <Tooltip title="Refresh Swaps">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={loading || isFetching}
              className="h-9 px-2.5"
              aria-label="Refresh swaps"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', (loading || isFetching) && 'animate-spin')} />
            </Button>
          </Tooltip>
        </div>
      </div>

      <div data-tour="swaps-tabs">
      <Tabs
        activeKey={activeTab}
        onChange={(v) => setActiveTab(v as 'offers' | 'my' | 'review')}
        listClassName="max-w-lg"
        items={[
          {
            key: 'offers',
            label: `Offers & Notices (${offersAndNotices.length})`,
            children: (
              <div className="pt-2 space-y-3">
                {offersAndNotices.length === 0 ? (
                  <Card className="text-center py-12 border-dashed">
                    <CardContent className="space-y-2">
                      <Radio className="h-8 w-8 text-muted-foreground mx-auto opacity-50" />
                      <h3 className="text-sm font-semibold">No Open Offers or Team Notices</h3>
                      <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                        Direct swap offers sent to you and open broadcast shifts from teammates will appear here.
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  offersAndNotices.map((s) => {
                    const { reqName } = getSwapParticipants(s);
                    const claimVarsId =
                      typeof claimMutation.variables === 'string'
                        ? claimMutation.variables
                        : claimMutation.variables?.swapId;
                    const isAccepting = claimMutation.isPending && claimVarsId === s._id;
                    const isDeclining =
                      declineMutation.isPending && declineMutation.variables === s._id;

                    return (
                      <Card key={s._id} className="border border-rule bg-paper">
                        <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm text-foreground">
                                {s.type === 'DIRECT'
                                  ? `Direct Offer from ${reqName}`
                                  : `Team Notice by ${reqName}`}
                              </span>
                              <Badge variant="outline" className="text-[11px]">
                                {s.type === 'DIRECT' ? 'Direct Teammate' : 'Post to Team'}
                              </Badge>
                              {renderStatusBadge(s.status)}
                              {s.reasonCategory && (
                                <Badge variant="secondary" className="text-[11px]">
                                  {s.reasonCategory}
                                </Badge>
                              )}
                            </div>
                            {renderShiftSides(s)}
                            <p className="text-xs text-ink-muted">
                              {s.type === 'BROADCAST' && s.tradePreference
                                ? `${SWAP_TRADE_PREFERENCE_LABELS[s.tradePreference]} · `
                                : ''}
                              {s.reason ? `"${s.reason}"` : 'Looking for shift coverage'}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setSelectedDetailSwapId(s._id)}
                              className="h-8 text-xs gap-1"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Details
                            </Button>

                            {s.type === 'DIRECT' ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleDeclineDirect(s._id)}
                                  loading={isDeclining}
                                  disabled={isAccepting}
                                  className="h-8 text-xs text-destructive hover:bg-destructive/10"
                                >
                                  <XCircle className="h-3.5 w-3.5 mr-1" />
                                  Pass
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() => handleAcceptDirect(s._id)}
                                  loading={isAccepting}
                                  disabled={isDeclining}
                                  className="h-8 text-xs"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                  Take it
                                </Button>
                              </>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() => setClaimTargetSwap(s)}
                                className="h-8 text-xs"
                              >
                                Claim Duty
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            ),
          },
          {
            key: 'my',
            label: `My Swaps (${mySwaps.length})`,
            children: (
              <div className="pt-2 space-y-3">
                {mySwaps.length === 0 ? (
                  <Card className="text-center py-12 border-dashed">
                    <CardContent className="space-y-2">
                      <ArrowRightLeft className="h-8 w-8 text-muted-foreground mx-auto opacity-50" />
                      <h3 className="text-sm font-semibold">No Personal Swaps Yet</h3>
                      <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                        Shift trades you initiate or participate in are tracked here across peer response and in-charge review.
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  mySwaps.map((s) => {
                    const { reqId, reqName, targetId, targetName, targetUser } =
                      getSwapParticipants(s);
                    const isRequester = Boolean(reqId && String(reqId) === String(user?._id));
                    const isTarget = Boolean(targetId && String(targetId) === String(user?._id));
                    const canRespondDirect =
                      !isRequester && s.type === 'DIRECT' && isTarget && s.status === 'OPEN';
                    const canCancel =
                      isRequester &&
                      (s.status === 'OPEN' || s.status === 'PENDING_APPROVAL' || s.status === 'ACCEPTED');

                    const statusMeta = getSwapStatusMeta(s.status);
                    const claimVarsId =
                      typeof claimMutation.variables === 'string'
                        ? claimMutation.variables
                        : claimMutation.variables?.swapId;
                    const isAccepting = claimMutation.isPending && claimVarsId === s._id;
                    const isDeclining =
                      declineMutation.isPending && declineMutation.variables === s._id;
                    const isCanceling =
                      cancelMutation.isPending && cancelMutation.variables === s._id;

                    const swapTitle =
                      s.type === 'DIRECT'
                        ? isTarget
                          ? `Swap Offer from ${reqName}`
                          : `Direct Trade with ${targetName}`
                        : isRequester
                          ? targetUser
                            ? `Team Notice Claimed by ${targetName}`
                            : 'Your Team Notice'
                          : `Claimed from ${reqName}`;

                    return (
                      <Card key={s._id} className="border border-rule bg-paper">
                        <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm text-foreground">
                                {swapTitle}
                              </span>
                              {renderStatusBadge(s.status)}
                              <span className="text-[11px] text-ink-muted tabular-nums">
                                Step {statusMeta.step}/3
                              </span>
                            </div>
                            {renderShiftSides(s)}
                            <p className="text-xs text-ink-muted">
                              Created: {new Date(s.createdAt).toLocaleDateString()} ·{' '}
                              {s.reason || 'No reason provided'}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setSelectedDetailSwapId(s._id)}
                              className="h-8 text-xs gap-1"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Details
                            </Button>

                            {canRespondDirect && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleDeclineDirect(s._id)}
                                  loading={isDeclining}
                                  disabled={isAccepting}
                                  className="h-8 text-xs text-destructive hover:bg-destructive/10"
                                >
                                  <XCircle className="h-3.5 w-3.5 mr-1" />
                                  Pass
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() => handleAcceptDirect(s._id)}
                                  loading={isAccepting}
                                  disabled={isDeclining}
                                  className="h-8 text-xs"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                  Take it
                                </Button>
                              </>
                            )}
                            {canCancel && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => cancelMutation.mutate(s._id)}
                                loading={isCanceling}
                                className="h-8 text-xs text-destructive hover:bg-destructive/10 gap-1"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Withdraw
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            ),
          },
          ...(isSupervisor
            ? [
                {
                  key: 'review',
                  label: `Approvals (${pendingApprovalCount})`,
                  children: (
                    <div className="pt-2 space-y-3">
                      {approvalQueue.length === 0 ? (
                        <Card className="text-center py-12 border-dashed">
                          <CardContent className="space-y-2">
                            <CheckCircle2 className="h-8 w-8 text-success mx-auto opacity-75" />
                            <h3 className="text-sm font-semibold">Approval Queue Clear</h3>
                            <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                              Accepted swaps awaiting in-charge approval and reviewed decisions will appear here.
                            </p>
                          </CardContent>
                        </Card>
                      ) : (
                        approvalQueue.map((s) => {
                          const { reqName, targetName } = getSwapParticipants(s);
                          const isPendingDecision =
                            s.status === 'PENDING_APPROVAL' || s.status === 'ACCEPTED';
                          const isReviewing =
                            reviewMutation.isPending && reviewMutation.variables?.swapId === s._id;

                          return (
                            <Card
                              key={s._id}
                              className={cn(
                                isPendingDecision
                                  ? 'border border-brand/30 bg-brand-surface/70'
                                  : 'border border-rule bg-card'
                              )}
                            >
                              <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-semibold text-sm text-foreground">
                                      {reqName} ↔ {targetName}
                                    </span>
                                    {renderStatusBadge(s.status)}
                                  </div>
                                  {renderShiftSides(s)}
                                  <p className="text-xs text-muted-foreground">
                                    Note: {s.reason || 'Mutual colleague agreement'}
                                    {s.supervisorNote ? ` • Remarks: ${s.supervisorNote}` : ''}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setSelectedDetailSwapId(s._id)}
                                    className="h-8 text-xs gap-1"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    Details
                                  </Button>

                                  {isPendingDecision && (
                                    <>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setRejectTargetSwap(s)}
                                        disabled={isReviewing}
                                        className="h-8 text-xs text-destructive hover:bg-destructive/10"
                                      >
                                        <XCircle className="h-3.5 w-3.5 mr-1" />
                                        Reject
                                      </Button>
                                      <Button
                                        size="sm"
                                        onClick={() => handleApprove(s._id)}
                                        loading={
                                          isReviewing &&
                                          reviewMutation.variables?.action === 'APPROVE'
                                        }
                                        className="h-8 text-xs"
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                        Approve Swap
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </CardContent>
                            </Card>
                          );
                        })
                      )}
                    </div>
                  ),
                },
              ]
            : []),
        ]}
      />
      </div>

      <ClaimSwapDialog
        swap={claimTargetSwap}
        open={Boolean(claimTargetSwap)}
        onOpenChange={(open) => {
          if (!open) setClaimTargetSwap(null);
        }}
      />

      <RejectSwapDialog
        open={Boolean(rejectTargetSwap)}
        onOpenChange={(open) => {
          if (!open) setRejectTargetSwap(null);
        }}
        loading={reviewMutation.isPending && reviewMutation.variables?.action === 'REJECT'}
        onConfirmReject={handleConfirmReject}
      />

      <SwapDetailDialog
        swap={activeDetailSwap}
        open={Boolean(detailSwapId)}
        onOpenChange={handleDetailOpenChange}
        currentUserId={user?._id}
        isSupervisor={isSupervisor}
        isBusy={
          claimMutation.isPending ||
          declineMutation.isPending ||
          reviewMutation.isPending ||
          cancelMutation.isPending
        }
        onAcceptDirect={handleAcceptDirect}
        onDeclineDirect={handleDeclineDirect}
        onOpenClaimBroadcast={(swap) => setClaimTargetSwap(swap)}
        onWithdraw={(id) => cancelMutation.mutate(id)}
        onApprove={handleApprove}
        onOpenReject={(swap) => setRejectTargetSwap(swap)}
      />
    </div>
  );
}
