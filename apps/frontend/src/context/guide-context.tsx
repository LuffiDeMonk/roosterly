import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate, useRouter, useRouterState } from '@tanstack/react-router';
import api from '@/api/axios';
import { createSingletonContext } from '@/context/create-singleton-context';
import { useAuth } from '@/context/auth-context';
import { useTeam } from '@/context/team-context';
import {
  GUIDE_MILESTONES,
  GUIDE_TOUR_STEPS,
  type GuideHubTab,
  type GuideMilestone,
  type GuideTourStep,
  type GuideTrack,
} from '@/components/guide/guide-data';

const STORAGE_PREFIX = 'roosterly_onboarding_v1:';

interface LocalOnboardingState {
  triggered?: boolean;
  completed: boolean;
  dismissed: boolean;
  completedSteps: string[];
}

const DEFAULT_STATE: LocalOnboardingState = {
  triggered: undefined,
  completed: false,
  dismissed: false,
  completedSteps: [],
};

function readLocalOnboarding(userId?: string): LocalOnboardingState | null {
  if (typeof window === 'undefined' || !userId) return null;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalOnboardingState>;
    return {
      triggered: typeof parsed.triggered === 'boolean' ? parsed.triggered : undefined,
      completed: Boolean(parsed.completed),
      dismissed: Boolean(parsed.dismissed),
      completedSteps: Array.isArray(parsed.completedSteps)
        ? parsed.completedSteps.filter((s): s is string => typeof s === 'string')
        : [],
    };
  } catch {
    return null;
  }
}

function writeLocalOnboarding(userId: string | undefined, state: LocalOnboardingState) {
  if (typeof window === 'undefined' || !userId) return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(state));
  } catch {
    // ignore storage write errors
  }
}

function getMilestoneForPath(pathname: string, hasTeams: boolean, isSupervisor: boolean): string | null {
  if (!hasTeams) return null;
  if (pathname === '/roster') return 'roster_explored';
  if (pathname.startsWith('/swaps')) return 'swaps_explored';
  if (pathname === '/leaves') return 'leaves_explored';
  if (pathname === '/incharge' && isSupervisor) return 'incharge_explored';
  return null;
}

interface GuideContextValue {
  isHubOpen: boolean;
  hubTab: GuideHubTab;
  setHubTab: (tab: GuideHubTab) => void;
  openHub: (tab?: GuideHubTab) => void;
  closeHub: () => void;

  isTourActive: boolean;
  activeTrack: GuideTrack;
  selectedRolePreview: 'SUPERVISOR' | 'STAFF';
  setSelectedRolePreview: (role: 'SUPERVISOR' | 'STAFF') => void;
  steps: GuideTourStep[];
  activeStepIndex: number;
  activeStep: GuideTourStep | null;
  isTourPausedByDialog: boolean;
  startTour: (options?: { track?: GuideTrack; stepId?: string }) => void;
  resumeTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (index: number) => void;
  stopTour: (options?: { markCompleted?: boolean }) => void;

  isOnboardingCompleted: boolean;
  isOnboardingDismissed: boolean;

  completedMilestones: string[];
  milestones: Array<GuideMilestone & { completed: boolean }>;
  completionPercent: number;
  markMilestone: (milestoneId: string) => void;
}

const GuideContext = createSingletonContext<GuideContextValue>('roosterly.GuideContext');

export const GuideProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, isAuthenticated, isLoading: authLoading, updateUser } = useAuth();
  const { teams, isSupervisor, isLoading: teamLoading } = useTeam();
  const navigate = useNavigate();
  const router = useRouter();
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;

  const [isHubOpen, setIsHubOpen] = useState(false);
  const [hubTab, setHubTab] = useState<GuideHubTab>('checklist');
  const [isTourActive, setIsTourActive] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [manualTrack, setManualTrack] = useState<GuideTrack | null>(null);
  const [rolePreviewOverride, setRolePreviewOverride] = useState<'SUPERVISOR' | 'STAFF' | null>(
    null
  );
  const [isTourPausedByDialog, setIsTourPausedByDialog] = useState(false);
  const [overridesByUserId, setOverridesByUserId] = useState<
    Record<string, LocalOnboardingState>
  >({});

  const autoTriggeredUserIdRef = useRef<string | null>(null);

  const selectedRolePreview: 'SUPERVISOR' | 'STAFF' =
    rolePreviewOverride ?? (isSupervisor ? 'SUPERVISOR' : 'STAFF');

  const setSelectedRolePreview = useCallback((role: 'SUPERVISOR' | 'STAFF') => {
    setRolePreviewOverride(role);
  }, []);

  const currentOnboardingState = useMemo<LocalOnboardingState>(() => {
    if (!user?._id) return DEFAULT_STATE;
    const localStored = overridesByUserId[user._id] ?? readLocalOnboarding(user._id);
    const remote = user.preferences?.onboarding;
    const remoteSteps = Array.isArray(remote?.completedSteps) ? remote.completedSteps : [];
    const localSteps = localStored?.completedSteps || [];

    const triggered =
      localStored?.triggered === true || remote?.triggered === true
        ? true
        : remote?.triggered === false
          ? false
          : undefined;

    return {
      triggered,
      completed: Boolean(remote?.completed || localStored?.completed),
      dismissed: Boolean(remote?.dismissed || localStored?.dismissed),
      completedSteps: Array.from(new Set([...remoteSteps, ...localSteps])),
    };
  }, [overridesByUserId, user]);

  const persistOnboarding = useCallback(
    async (updater: (prev: LocalOnboardingState) => LocalOnboardingState) => {
      if (!user?._id) return;

      const userId = user._id;
      const nextState = updater(currentOnboardingState);

      writeLocalOnboarding(userId, nextState);
      setOverridesByUserId((prev) => ({ ...prev, [userId]: nextState }));

      updateUser({
        preferences: {
          ...user.preferences,
          onboarding: {
            triggered: nextState.triggered,
            completed: nextState.completed,
            dismissed: nextState.dismissed,
            completedSteps: nextState.completedSteps,
            lastUpdatedAt: new Date().toISOString(),
          },
        },
      });

      try {
        await api.patch('/api/auth/onboarding', {
          triggered: nextState.triggered,
          completed: nextState.completed,
          dismissed: nextState.dismissed,
          completedSteps: nextState.completedSteps,
        });
      } catch {
        // Local storage + in-memory state remain intact if backend call fails transiently
      }
    },
    [currentOnboardingState, updateUser, user]
  );

  const hasTeams = teams.length > 0;
  const derivedTrack: GuideTrack = !hasTeams
    ? 'SETUP'
    : isSupervisor
      ? 'SUPERVISOR'
      : 'STAFF';
  const activeTrack: GuideTrack = manualTrack || derivedTrack;

  const steps = useMemo(() => GUIDE_TOUR_STEPS[activeTrack], [activeTrack]);
  const effectiveTourActive = isAuthenticated && isTourActive;
  const effectiveHubOpen = isAuthenticated && isHubOpen;
  const activeStep = effectiveTourActive ? steps[activeStepIndex] || steps[0] || null : null;

  const markMilestone = useCallback(
    (milestoneId: string) => {
      const userId = user?._id;
      if (!userId || !milestoneId) return;
      if (currentOnboardingState.completedSteps.includes(milestoneId)) return;

      const nextSteps = Array.from(
        new Set([...currentOnboardingState.completedSteps, milestoneId])
      );
      const nextState: LocalOnboardingState = {
        ...currentOnboardingState,
        completedSteps: nextSteps,
      };
      writeLocalOnboarding(userId, nextState);
      setOverridesByUserId((prev) => ({ ...prev, [userId]: nextState }));
      void api
        .patch('/api/auth/onboarding', {
          completedSteps: nextSteps,
        })
        .catch(() => undefined);
    },
    [currentOnboardingState, user]
  );

  // Track route exploration milestones via TanStack Router event subscription
  useEffect(() => {
    if (!isAuthenticated || !user?._id) return;
    return router.subscribe('onResolved', (event) => {
      const nextPath = event.toLocation.pathname;
      const milestoneId = getMilestoneForPath(nextPath, hasTeams, isSupervisor);
      if (milestoneId) {
        markMilestone(milestoneId);
      }
    });
  }, [hasTeams, isAuthenticated, isSupervisor, markMilestone, router, user?._id]);

  // Automatically trigger the interactive walkthrough once on a new user's first login
  const isAuthRoute = currentPath === '/login' || currentPath === '/register';
  const shouldAutoTrigger =
    isAuthenticated &&
    !authLoading &&
    !teamLoading &&
    !isAuthRoute &&
    Boolean(user?._id) &&
    currentOnboardingState.triggered === false &&
    !currentOnboardingState.completed &&
    !currentOnboardingState.dismissed;

  useEffect(() => {
    const userId = user?._id;
    if (!userId) {
      autoTriggeredUserIdRef.current = null;
      return;
    }
    if (!shouldAutoTrigger) return;
    if (autoTriggeredUserIdRef.current === userId) return;

    const timer = window.setTimeout(() => {
      if (autoTriggeredUserIdRef.current === userId) return;
      autoTriggeredUserIdRef.current = userId;

      const initialStep = GUIDE_TOUR_STEPS[derivedTrack]?.[0];
      const nextSteps =
        initialStep?.milestoneId && initialStep.milestoneId !== 'tour_completed'
          ? Array.from(
              new Set([...currentOnboardingState.completedSteps, initialStep.milestoneId])
            )
          : currentOnboardingState.completedSteps;

      const nextState: LocalOnboardingState = {
        ...currentOnboardingState,
        triggered: true,
        completedSteps: nextSteps,
      };

      writeLocalOnboarding(userId, nextState);
      setOverridesByUserId((prev) => ({ ...prev, [userId]: nextState }));
      updateUser({
        preferences: {
          ...user?.preferences,
          onboarding: {
            triggered: true,
            completed: nextState.completed,
            dismissed: nextState.dismissed,
            completedSteps: nextSteps,
            lastUpdatedAt: new Date().toISOString(),
          },
        },
      });
      void api
        .patch('/api/auth/onboarding', {
          triggered: true,
          completedSteps: nextSteps,
        })
        .catch(() => undefined);

      setManualTrack(null);
      setActiveStepIndex(0);
      setIsHubOpen(false);
      setIsTourActive(true);
    }, 180);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    currentOnboardingState,
    derivedTrack,
    shouldAutoTrigger,
    updateUser,
    user,
  ]);

  // Navigate automatically when the active tour step targets another route
  useEffect(() => {
    if (!effectiveTourActive || !activeStep?.route) return;
    const isAlreadyOnRoute =
      activeStep.route === '/'
        ? currentPath === '/'
        : currentPath === activeStep.route || currentPath.startsWith(`${activeStep.route}/`);

    if (!isAlreadyOnRoute) {
      void navigate({ to: activeStep.route });
    }
  }, [activeStep, currentPath, effectiveTourActive, navigate]);

  // Yield spotlight cleanly if a Radix dialog opens above the tour (e.g. Join/Create/Shift modal)
  useEffect(() => {
    if (!effectiveTourActive || typeof document === 'undefined') {
      return;
    }

    const checkDialogs = () => {
      const hasOpenDialog = Boolean(
        document.querySelector('[data-slot="dialog-content"][data-state="open"]')
      );
      setIsTourPausedByDialog(hasOpenDialog);
    };

    checkDialogs();
    const observer = new MutationObserver(checkDialogs);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-state'],
    });

    return () => {
      observer.disconnect();
      setIsTourPausedByDialog(false);
    };
  }, [effectiveTourActive]);

  const openHub = useCallback((tab: GuideHubTab = 'checklist') => {
    setHubTab(tab);
    setIsTourActive(false);
    setIsHubOpen(true);
  }, []);

  const closeHub = useCallback(() => {
    setIsHubOpen(false);
  }, []);

  const recordStepMilestone = useCallback(
    (step?: GuideTourStep) => {
      if (step?.milestoneId && step.milestoneId !== 'tour_completed') {
        markMilestone(step.milestoneId);
      }
    },
    [markMilestone]
  );

  const startTour = useCallback(
    (options?: { track?: GuideTrack; stepId?: string }) => {
      const nextTrack = options?.track || derivedTrack;
      const trackSteps = GUIDE_TOUR_STEPS[nextTrack];
      let nextIdx = 0;

      if (options?.stepId) {
        const matchIdx = trackSteps.findIndex((s) => s.id === options.stepId);
        if (matchIdx >= 0) nextIdx = matchIdx;
      }

      setManualTrack(options?.track || null);
      setActiveStepIndex(nextIdx);
      setIsHubOpen(false);
      setIsTourActive(true);
      recordStepMilestone(trackSteps[nextIdx]);
    },
    [derivedTrack, recordStepMilestone]
  );

  const resumeTour = useCallback(() => {
    setIsHubOpen(false);
    setIsTourActive(true);
  }, []);

  const stopTour = useCallback(
    (options?: { markCompleted?: boolean }) => {
      setIsTourActive(false);
      setManualTrack(null);
      if (options?.markCompleted) {
        void persistOnboarding((prev) => ({
          ...prev,
          triggered: true,
          completed: true,
          dismissed: true,
          completedSteps: Array.from(new Set([...prev.completedSteps, 'tour_completed'])),
        }));
      } else {
        void persistOnboarding((prev) => ({
          ...prev,
          triggered: true,
          dismissed: true,
        }));
      }
    },
    [persistOnboarding]
  );

  const nextStep = useCallback(() => {
    if (activeStepIndex + 1 >= steps.length) {
      stopTour({ markCompleted: true });
    } else {
      const targetIndex = activeStepIndex + 1;
      setActiveStepIndex(targetIndex);
      recordStepMilestone(steps[targetIndex]);
    }
  }, [activeStepIndex, recordStepMilestone, steps, stopTour]);

  const prevStep = useCallback(() => {
    const targetIndex = Math.max(0, activeStepIndex - 1);
    setActiveStepIndex(targetIndex);
    recordStepMilestone(steps[targetIndex]);
  }, [activeStepIndex, recordStepMilestone, steps]);

  const goToStep = useCallback(
    (index: number) => {
      if (index < 0 || index >= steps.length) return;
      setActiveStepIndex(index);
      recordStepMilestone(steps[index]);
    },
    [recordStepMilestone, steps]
  );

  const currentRouteMilestone = getMilestoneForPath(currentPath, hasTeams, isSupervisor);
  const completedMilestones = useMemo(() => {
    const base = new Set(currentOnboardingState.completedSteps);
    if (hasTeams) base.add('ward_connected');
    if (currentRouteMilestone) base.add(currentRouteMilestone);
    return Array.from(base);
  }, [currentOnboardingState.completedSteps, currentRouteMilestone, hasTeams]);

  const milestones = useMemo(() => {
    const roleFilter: 'SUPERVISOR' | 'STAFF' | 'SETUP' = !hasTeams
      ? 'SETUP'
      : selectedRolePreview;

    return GUIDE_MILESTONES.filter((m) => m.roles.includes(roleFilter)).map((m) => ({
      ...m,
      completed: completedMilestones.includes(m.id),
    }));
  }, [completedMilestones, hasTeams, selectedRolePreview]);

  const completionPercent = useMemo(() => {
    if (!milestones.length) return 0;
    const done = milestones.filter((m) => m.completed).length;
    return Math.round((done / milestones.length) * 100);
  }, [milestones]);

  return (
    <GuideContext.Provider
      value={{
        isHubOpen: effectiveHubOpen,
        hubTab,
        setHubTab,
        openHub,
        closeHub,
        isTourActive: effectiveTourActive,
        activeTrack,
        selectedRolePreview,
        setSelectedRolePreview,
        steps,
        activeStepIndex,
        activeStep,
        isTourPausedByDialog,
        startTour,
        resumeTour,
        nextStep,
        prevStep,
        goToStep,
        stopTour,
        isOnboardingCompleted: currentOnboardingState.completed,
        isOnboardingDismissed: currentOnboardingState.dismissed,
        completedMilestones,
        milestones,
        completionPercent,
        markMilestone,
      }}
    >
      {children}
    </GuideContext.Provider>
  );
};

export const useGuide = (): GuideContextValue => {
  const ctx = useContext(GuideContext);
  if (!ctx) {
    throw new Error('useGuide must be used within a GuideProvider');
  }
  return ctx;
};
