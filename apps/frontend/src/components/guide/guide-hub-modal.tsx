import React, { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Modal,
  Tabs,
} from '@/components/shared';
import { useGuide } from '@/context/guide-context';
import { useTeam } from '@/context/team-context';
import { JoinTeamDialog } from '@/components/layout/join-team-dialog';
import { CreateTeamDialog } from '@/components/layout/create-team-dialog';
import { GuideWorkflowLab } from '@/components/guide/guide-workflow-lab';
import { SHIFT_LEGEND_ITEMS, type GuideHubTab } from '@/components/guide/guide-data';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Hospital,
  Keyboard,
  Layers,
  Play,
  Plus,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const GuideHubModal: React.FC = () => {
  const {
    isHubOpen,
    closeHub,
    hubTab,
    setHubTab,
    selectedRolePreview,
    setSelectedRolePreview,
    startTour,
    resumeTour,
    milestones,
    completionPercent,
    markMilestone,
  } = useGuide();
  const { teams, isSupervisor } = useTeam();
  const navigate = useNavigate();

  const [showJoin, setShowJoin] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  const hasTeams = teams.length > 0;
  const activeTrack = !hasTeams
    ? 'SETUP'
    : selectedRolePreview === 'SUPERVISOR'
      ? 'SUPERVISOR'
      : 'STAFF';

  const handleMilestoneAction = (milestone: (typeof milestones)[number]) => {
    if (milestone.id === 'ward_connected' && !hasTeams) {
      closeHub();
      setShowJoin(true);
      return;
    }
    if (milestone.hubTab) {
      setHubTab(milestone.hubTab);
      return;
    }
    if (milestone.id === 'tour_completed') {
      startTour({ track: activeTrack });
      return;
    }
    const targetStepId = milestone.stepByTrack?.[activeTrack];
    if (targetStepId) {
      startTour({ track: activeTrack, stepId: targetStepId });
      return;
    }
    if (milestone.route) {
      closeHub();
      void navigate({ to: milestone.route });
    }
  };

  return (
    <>
      <Modal
        open={isHubOpen}
        onOpenChange={(open) => {
          if (!open) closeHub();
        }}
        onCancel={closeHub}
        width={760}
        title={
          <div className="flex items-start justify-between gap-3 pr-8">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-[var(--radius-input)] bg-brand-soft text-brand border border-brand/20 shrink-0">
                <Compass className="h-4.5 w-4.5" />
              </span>
              <div>
                <div className="text-base sm:text-lg font-semibold text-foreground leading-tight">
                  Ward Guide
                </div>
                <p className="text-xs font-normal text-muted-foreground mt-0.5">
                  Page walkthrough, shift rules sandbox, and shift code reference
                </p>
              </div>
            </div>
            <Badge variant="brand" className="text-xs fig shrink-0 hidden sm:inline-flex">
              {completionPercent}% complete
            </Badge>
          </div>
        }
        footer={
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={closeHub}>
              Close
            </Button>
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={resumeTour}
              className="gap-1.5 font-semibold"
            >
              <Play className="h-3.5 w-3.5" />
              Resume walkthrough
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Role Track Switcher + Progress */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[var(--radius-input)] border border-brand/15 bg-brand-surface p-3.5">
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-foreground">
                  Setup checklist
                </span>
                <span className="text-ink-muted fig font-medium">
                  {milestones.filter((m) => m.completed).length} of {milestones.length} done
                </span>
              </div>
              <div
                className="h-2 w-full rounded-full bg-paper-3 overflow-hidden"
                role="progressbar"
                aria-valuenow={completionPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Guide checklist progress"
              >
                <div
                  className="h-full rounded-full bg-brand transition-[width] duration-300"
                  style={{ width: `${completionPercent}%` }}
                />
              </div>
            </div>

            {hasTeams && (
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-medium text-ink-muted">Role view:</span>
                <div className="coral-groove inline-flex items-center p-0.5 rounded-[var(--radius-input)] gap-0.5">
                  {(['STAFF', 'SUPERVISOR'] as const).map((role) => {
                    const active = selectedRolePreview === role;
                    const isActual =
                      (role === 'SUPERVISOR' && isSupervisor) ||
                      (role === 'STAFF' && !isSupervisor);
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setSelectedRolePreview(role)}
                        className={cn(
                          'px-2.5 py-1 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1',
                          active
                            ? 'bg-card text-brand shadow-xs border border-brand/20'
                            : 'text-ink-muted hover:text-brand'
                        )}
                      >
                        <span>{role === 'SUPERVISOR' ? 'Supervisor' : 'Staff'}</span>
                        {isActual && (
                          <span className="text-[10px] text-signal-deep font-medium">
                            (You)
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Hub Tabs */}
          <Tabs
            activeKey={hubTab}
            onChange={(key) => setHubTab(key as GuideHubTab)}
            items={[
              {
                key: 'checklist',
                label: 'Checklist',
                icon: <CheckCircle2 className="h-3.5 w-3.5" />,
                children: (
                  <div className="space-y-3">
                    {!hasTeams && (
                      <Card className="border border-brand/30 bg-brand-soft/45 shadow-none" size="sm">
                        <CardContent className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            <span className="p-2 rounded-[var(--radius-input)] bg-brand text-brand-ink shrink-0">
                              <Hospital className="h-4 w-4" />
                            </span>
                            <div className="space-y-0.5">
                              <div className="text-xs font-semibold text-foreground">
                                Connect to a clinical ward
                              </div>
                              <p className="text-xs text-ink-2">
                                Enter a 6-character code from your supervisor or create a ward to begin scheduling.
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                closeHub();
                                setShowJoin(true);
                              }}
                              className="h-8 text-xs gap-1"
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              Join Code
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="accent"
                              onClick={() => {
                                closeHub();
                                setShowCreate(true);
                              }}
                              className="h-8 text-xs gap-1"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Create Ward
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    <div className="space-y-2">
                      {milestones.map((item, idx) => (
                        <div
                          key={item.id}
                          className={cn(
                            'flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-[var(--radius-input)] border transition-colors',
                            item.completed
                              ? 'border-success/30 bg-success-bg/45'
                              : 'border-rule bg-card hover:border-brand/35'
                          )}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <span
                              className={cn(
                                'mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold shrink-0 fig',
                                item.completed
                                  ? 'bg-success text-white'
                                  : 'bg-brand-soft text-brand border border-brand/25'
                              )}
                            >
                              {item.completed ? (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              ) : (
                                idx + 1
                              )}
                            </span>
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-xs font-semibold text-foreground">
                                {item.title}
                              </div>
                              <p className="text-xs text-muted-foreground leading-relaxed">
                                {item.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            <Button
                              type="button"
                              size="sm"
                              variant={item.completed ? 'ghost' : 'outline'}
                              onClick={() => handleMilestoneAction(item)}
                              className="h-8 text-xs gap-1"
                            >
                              <span>
                                {item.hubTab
                                  ? 'Open sandbox'
                                  : item.id === 'tour_completed'
                                    ? item.completed
                                      ? 'Replay'
                                      : 'Start'
                                    : item.completed
                                      ? 'Review'
                                      : 'Go to step'}
                              </span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ),
              },
              {
                key: 'sandbox',
                label: 'Shift Rules Sandbox',
                icon: <Layers className="h-3.5 w-3.5" />,
                children: (
                  <GuideWorkflowLab
                    defaultRole={selectedRolePreview}
                    onInteract={() => markMilestone('lab_completed')}
                  />
                ),
              },
              {
                key: 'legend',
                label: 'Shift Legend',
                icon: <BookOpen className="h-3.5 w-3.5" />,
                children: (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {SHIFT_LEGEND_ITEMS.map((shift) => (
                        <div
                          key={shift.code}
                          className="p-3.5 rounded-[var(--radius-input)] border border-rule bg-card space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="px-2 py-0.5 rounded-[6px] text-xs font-semibold fig"
                                style={shift.badgeStyle}
                              >
                                {shift.code}
                              </span>
                              <span className="text-xs font-semibold text-foreground">
                                {shift.name}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono text-ink-muted fig">
                              {shift.window}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {shift.detail}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-[var(--radius-input)] border border-rule bg-paper-2/60 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                          <ShieldAlert className="h-4 w-4 text-signal-deep" />
                          <span>Status and conflict markers</span>
                        </div>
                        <ul className="space-y-1.5 text-xs text-ink-2">
                          <li>
                            <strong>Draft vs. Published:</strong> Draft weeks let supervisors edit privately. Publishing notifies staff and opens swaps for the next 28 days.
                          </li>
                          <li>
                            <strong>Blocking error (!):</strong> Double-booking or assignment on approved leave. Must be resolved or overridden to publish.
                          </li>
                          <li>
                            <strong>Rest warning (▲):</strong> Short turnaround under 11h or consecutive night runs flagged for review.
                          </li>
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-[var(--radius-input)] border border-rule bg-paper-2/60 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                          <Keyboard className="h-4 w-4 text-brand" />
                          <span>Walkthrough keyboard keys</span>
                        </div>
                        <ul className="space-y-1.5 text-xs text-ink-2">
                          <li>
                            <kbd className="px-1.5 py-0.5 rounded border border-rule bg-card text-[11px] font-mono">
                              →
                            </kbd>{' '}
                            Next step
                          </li>
                          <li>
                            <kbd className="px-1.5 py-0.5 rounded border border-rule bg-card text-[11px] font-mono">
                              ←
                            </kbd>{' '}
                            Previous step
                          </li>
                          <li>
                            <kbd className="px-1.5 py-0.5 rounded border border-rule bg-card text-[11px] font-mono">
                              Esc
                            </kbd>{' '}
                            Close walkthrough
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                ),
              },
            ]}
          />
        </div>
      </Modal>

      <JoinTeamDialog open={showJoin} onOpenChange={setShowJoin} />
      <CreateTeamDialog open={showCreate} onOpenChange={setShowCreate} />
    </>
  );
};
