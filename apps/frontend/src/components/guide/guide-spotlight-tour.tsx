import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Badge, Button } from '@/components/shared';
import { useGuide } from '@/context/guide-context';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Layers,
  MousePointerClick,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

type ResolvedPlacement = 'top' | 'bottom' | 'left' | 'right' | 'center';

const CUTOUT_PADDING = 8;
const POPOVER_GAP = 14;
const VIEWPORT_MARGIN = 12;

function isElementVisible(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden';
}

export const GuideSpotlightTour: React.FC = () => {
  const {
    isTourActive,
    activeTrack,
    steps,
    activeStepIndex,
    activeStep,
    isTourPausedByDialog,
    nextStep,
    prevStep,
    goToStep,
    stopTour,
    openHub,
  } = useGuide();

  const titleId = useId();
  const descId = useId();
  const cardRef = useRef<HTMLDivElement>(null);

  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  });
  const [cardSize, setCardSize] = useState<{ w: number; h: number }>({
    w: 380,
    h: 320,
  });

  // Measure target element continuously during step, scroll, resize, and async data loads
  useEffect(() => {
    if (!isTourActive || !activeStep || isTourPausedByDialog) {
      return;
    }

    let cancelled = false;
    let scrolledForStep = false;
    let resizeObserver: ResizeObserver | null = null;
    let mutationObserver: MutationObserver | null = null;
    let rafId = 0;

    const measure = () => {
      if (cancelled) return;
      setViewport({ w: window.innerWidth, h: window.innerHeight });

      if (!activeStep.target) {
        setTargetRect(null);
        return;
      }

      const el = document.querySelector(`[data-tour="${activeStep.target}"]`);
      if (!el || !isElementVisible(el)) {
        setTargetRect(null);
        return;
      }

      if (!scrolledForStep) {
        scrolledForStep = true;
        const prefersReducedMotion = window.matchMedia(
          '(prefers-reduced-motion: reduce)'
        ).matches;
        el.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'center',
          inline: 'nearest',
        });
      }

      const raw = el.getBoundingClientRect();
      const top = Math.max(4, raw.top - CUTOUT_PADDING);
      const left = Math.max(4, raw.left - CUTOUT_PADDING);
      const right = Math.min(window.innerWidth - 4, raw.right + CUTOUT_PADDING);
      const bottom = Math.min(window.innerHeight - 4, raw.bottom + CUTOUT_PADDING);

      setTargetRect({
        top,
        left,
        width: Math.max(0, right - left),
        height: Math.max(0, bottom - top),
        right,
        bottom,
      });

      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver.observe(el);
      }
    };

    const scheduleMeasure = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measure);
    };

    resizeObserver = new ResizeObserver(scheduleMeasure);
    mutationObserver = new MutationObserver(scheduleMeasure);
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });

    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);

    measure();
    const settleTimer = window.setTimeout(measure, 180);
    const lateTimer = window.setTimeout(measure, 550);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.clearTimeout(lateTimer);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [activeStep, isTourActive, isTourPausedByDialog]);

  // Track rendered tour card dimensions for collision-free placement
  useLayoutEffect(() => {
    const node = cardRef.current;
    if (!node || !isTourActive || isTourPausedByDialog) return;

    const updateSize = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setCardSize({ w: rect.width, h: rect.height });
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(node);
    return () => ro.disconnect();
  }, [activeStepIndex, isTourActive, isTourPausedByDialog]);

  // Route focus softly into the tour dialog when user steps through tour
  useEffect(() => {
    if (!isTourActive || isTourPausedByDialog) return;
    const timer = window.setTimeout(() => {
      cardRef.current?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [activeStepIndex, isTourActive, isTourPausedByDialog]);

  // Keyboard navigation (Next / Back / Escape)
  useEffect(() => {
    if (!isTourActive || isTourPausedByDialog) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );
      if (isEditable) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        stopTour();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextStep();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevStep();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTourActive, isTourPausedByDialog, nextStep, prevStep, stopTour]);

  if (!isTourActive || !activeStep) return null;

  if (isTourPausedByDialog) {
    return (
      <div className="fixed bottom-4 left-4 z-[390] flex items-center gap-2.5 rounded-full border border-brand/30 bg-card/95 backdrop-blur-md px-3.5 py-2 shadow-[var(--shadow-popover)]">
        <Compass className="h-4 w-4 text-brand shrink-0" />
        <span className="text-xs font-medium text-foreground">
          Walkthrough paused ({activeStepIndex + 1}/{steps.length})
        </span>
        <button
          type="button"
          onClick={() => stopTour()}
          className="text-xs font-semibold text-signal-deep hover:underline cursor-pointer"
        >
          End
        </button>
      </div>
    );
  }

  const isSmallViewport = viewport.w < 640;
  const maxCardW = Math.min(400, viewport.w - VIEWPORT_MARGIN * 2);
  const measuredW = Math.min(cardSize.w || maxCardW, maxCardW);
  const measuredH = Math.min(cardSize.h || 300, viewport.h - VIEWPORT_MARGIN * 2);

  let resolvedPlacement: ResolvedPlacement = 'center';
  let cardTop = Math.max(VIEWPORT_MARGIN, (viewport.h - measuredH) / 2);
  let cardLeft = Math.max(VIEWPORT_MARGIN, (viewport.w - measuredW) / 2);

  if (targetRect && !isSmallViewport) {
    const preferred = activeStep.placement || 'bottom';
    const spaceTop = targetRect.top - VIEWPORT_MARGIN;
    const spaceBottom = viewport.h - targetRect.bottom - VIEWPORT_MARGIN;
    const spaceLeft = targetRect.left - VIEWPORT_MARGIN;
    const spaceRight = viewport.w - targetRect.right - VIEWPORT_MARGIN;

    const fits = (side: ResolvedPlacement) => {
      if (side === 'bottom') return spaceBottom >= measuredH + POPOVER_GAP;
      if (side === 'top') return spaceTop >= measuredH + POPOVER_GAP;
      if (side === 'right') return spaceRight >= measuredW + POPOVER_GAP;
      if (side === 'left') return spaceLeft >= measuredW + POPOVER_GAP;
      return true;
    };

    const order: ResolvedPlacement[] =
      preferred === 'top'
        ? ['top', 'bottom', 'right', 'left', 'center']
        : preferred === 'left'
          ? ['left', 'right', 'bottom', 'top', 'center']
          : preferred === 'right'
            ? ['right', 'left', 'bottom', 'top', 'center']
            : preferred === 'center'
              ? ['center']
              : ['bottom', 'top', 'right', 'left', 'center'];

    resolvedPlacement = order.find(fits) || 'center';

    const targetCenterX = targetRect.left + targetRect.width / 2;
    const targetCenterY = targetRect.top + targetRect.height / 2;

    if (resolvedPlacement === 'bottom') {
      cardTop = targetRect.bottom + POPOVER_GAP;
      cardLeft = targetCenterX - measuredW / 2;
    } else if (resolvedPlacement === 'top') {
      cardTop = targetRect.top - measuredH - POPOVER_GAP;
      cardLeft = targetCenterX - measuredW / 2;
    } else if (resolvedPlacement === 'right') {
      cardTop = targetCenterY - measuredH / 2;
      cardLeft = targetRect.right + POPOVER_GAP;
    } else if (resolvedPlacement === 'left') {
      cardTop = targetCenterY - measuredH / 2;
      cardLeft = targetRect.left - measuredW - POPOVER_GAP;
    }

    cardLeft = Math.max(
      VIEWPORT_MARGIN,
      Math.min(cardLeft, viewport.w - measuredW - VIEWPORT_MARGIN)
    );
    cardTop = Math.max(
      VIEWPORT_MARGIN,
      Math.min(cardTop, viewport.h - measuredH - VIEWPORT_MARGIN)
    );
  } else if (targetRect && isSmallViewport) {
    const targetMidY = targetRect.top + targetRect.height / 2;
    if (targetMidY < viewport.h / 2) {
      resolvedPlacement = 'bottom';
      cardTop = Math.max(VIEWPORT_MARGIN, viewport.h - measuredH - VIEWPORT_MARGIN);
    } else {
      resolvedPlacement = 'top';
      cardTop = VIEWPORT_MARGIN;
    }
    cardLeft = VIEWPORT_MARGIN;
  }

  const isLastStep = activeStepIndex + 1 >= steps.length;
  const progressPct = Math.round(((activeStepIndex + 1) / steps.length) * 100);

  const arrowLeft = targetRect
    ? Math.max(20, Math.min(measuredW - 20, targetRect.left + targetRect.width / 2 - cardLeft))
    : measuredW / 2;
  const arrowTop = targetRect
    ? Math.max(20, Math.min(measuredH - 20, targetRect.top + targetRect.height / 2 - cardTop))
    : measuredH / 2;

  return (
    <>
      {targetRect ? (
        <div className="fixed inset-0 z-[380] pointer-events-none" aria-hidden="true">
          <div
            className="fixed left-0 right-0 top-0 bg-ink/45 dark:bg-black/65 pointer-events-auto transition-all duration-200"
            style={{ height: Math.max(0, targetRect.top) }}
          />
          <div
            className="fixed left-0 right-0 bottom-0 bg-ink/45 dark:bg-black/65 pointer-events-auto transition-all duration-200"
            style={{ top: Math.min(viewport.h, targetRect.bottom) }}
          />
          <div
            className="fixed left-0 bg-ink/45 dark:bg-black/65 pointer-events-auto transition-all duration-200"
            style={{
              top: targetRect.top,
              height: targetRect.height,
              width: Math.max(0, targetRect.left),
            }}
          />
          <div
            className="fixed right-0 bg-ink/45 dark:bg-black/65 pointer-events-auto transition-all duration-200"
            style={{
              top: targetRect.top,
              height: targetRect.height,
              left: Math.min(viewport.w, targetRect.right),
            }}
          />
          <div
            className="fixed rounded-[var(--radius-card)] border-2 border-brand shadow-[0_0_0_2px_rgba(255,255,255,0.4),0_0_28px_rgba(14,90,106,0.35)] transition-all duration-200 pointer-events-none"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
            }}
          />
        </div>
      ) : (
        <div
          className="fixed inset-0 z-[380] bg-ink/45 dark:bg-black/65 backdrop-blur-[1px]"
          aria-hidden="true"
        />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        style={{
          top: cardTop,
          left: cardLeft,
          width: isSmallViewport ? viewport.w - VIEWPORT_MARGIN * 2 : maxCardW,
        }}
        className={cn(
          'fixed z-[390] rounded-[var(--radius-card)] bg-card text-card-foreground border border-brand/25 shadow-[var(--shadow-modal)] outline-none',
          'max-h-[calc(100dvh-24px)] flex flex-col transition-[top,left] duration-200 ease-out'
        )}
      >
        {targetRect && !isSmallViewport && resolvedPlacement !== 'center' && (
          <span
            aria-hidden="true"
            className={cn(
              'absolute h-3 w-3 rotate-45 bg-card border-brand/25 pointer-events-none',
              resolvedPlacement === 'bottom' && '-top-1.5 -translate-x-1/2 border-l border-t',
              resolvedPlacement === 'top' && '-bottom-1.5 -translate-x-1/2 border-r border-b',
              resolvedPlacement === 'right' && '-left-1.5 -translate-y-1/2 border-l border-b',
              resolvedPlacement === 'left' && '-right-1.5 -translate-y-1/2 border-r border-t'
            )}
            style={
              resolvedPlacement === 'bottom' || resolvedPlacement === 'top'
                ? { left: arrowLeft }
                : { top: arrowTop }
            }
          />
        )}

        <div className="h-1 w-full bg-paper-2 shrink-0 rounded-t-[var(--radius-card)] overflow-hidden">
          <div
            className="h-full bg-signal transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto scrollbar-on-scroll">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Badge variant="brand" className="text-[11px] fig">
                {activeStep.chapter}
              </Badge>
              <span className="text-[11px] text-ink-muted fig font-medium">
                {activeStepIndex + 1} / {steps.length}
              </span>
              <span className="text-[11px] text-ink-muted hidden sm:inline">
                · {activeTrack === 'SUPERVISOR' ? 'Supervisor' : activeTrack === 'SETUP' ? 'Setup' : 'Staff'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => stopTour()}
              aria-label="Exit ward walkthrough"
              className="flex size-7 items-center justify-center rounded-full bg-paper-2 hover:bg-paper-3 text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-1.5" aria-live="polite">
            <h2
              id={titleId}
              className="text-base font-semibold tracking-tight text-foreground leading-snug"
            >
              {activeStep.title}
            </h2>
            <p id={descId} className="text-xs sm:text-[13px] text-ink-2 leading-relaxed">
              {activeStep.description}
            </p>
          </div>

          {activeStep.actionHint && (
            <div className="rounded-[var(--radius-input)] border border-brand/20 bg-brand-surface px-3 py-2.5 flex items-start gap-2 text-xs">
              <MousePointerClick className="h-4 w-4 text-brand shrink-0 mt-0.5" />
              <span className="text-ink-2 leading-relaxed">{activeStep.actionHint}</span>
            </div>
          )}

          {activeStep.rules && activeStep.rules.length > 0 && (
            <ul className="space-y-1 text-xs text-muted-foreground">
              {activeStep.rules.map((rule) => (
                <li key={rule} className="flex items-start gap-2">
                  <Check className="h-3.5 w-3.5 text-brand shrink-0 mt-0.5" />
                  <span className="leading-snug">{rule}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1 flex-wrap" role="group" aria-label="Walkthrough steps">
              {steps.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToStep(idx)}
                  aria-label={`Jump to step ${idx + 1}: ${s.title}`}
                  aria-current={idx === activeStepIndex ? 'step' : undefined}
                  className={cn(
                    'h-2 rounded-full transition-all cursor-pointer',
                    idx === activeStepIndex
                      ? 'w-5 bg-brand'
                      : idx < activeStepIndex
                        ? 'w-2 bg-brand/45 hover:bg-brand/70'
                        : 'w-2 bg-rule-2 hover:bg-brand/45'
                  )}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => openHub('sandbox')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline cursor-pointer shrink-0"
            >
              <Layers className="h-3 w-3" />
              Rules sandbox
            </button>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3 border-t border-border bg-paper/75 rounded-b-[var(--radius-card)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            {activeStepIndex > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={prevStep}
                className="h-8 text-xs gap-1"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => stopTour()}
                className="h-8 text-xs text-muted-foreground"
              >
                Skip
              </Button>
            )}
          </div>

          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={nextStep}
            className="h-8 text-xs gap-1 font-semibold"
          >
            <span>{isLastStep ? 'Done' : 'Next'}</span>
            {isLastStep ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <ArrowRight className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </div>
    </>
  );
};
