import {
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
} from 'react';

export const SLIDING_INDICATOR_BASE_CLASS =
  'pointer-events-none absolute left-0 top-0 z-0 bg-card border shadow-[var(--shadow-card)] transition-[transform,width,height,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:hidden';

interface UseSlidingIndicatorOptions {
  containerRef: RefObject<HTMLElement | null>;
  activeSelector: string;
  activeKey?: string | number | boolean;
}

function measureAndPositionIndicator(
  container: HTMLElement | null,
  indicator: HTMLSpanElement | null,
  activeSelector: string,
  hasPositionedRef: RefObject<boolean>,
) {
  if (!container || !indicator) return;

  const activeEl = container.querySelector<HTMLElement>(activeSelector);
  if (!activeEl) {
    indicator.style.opacity = '0';
    return;
  }

  const x = activeEl.offsetLeft;
  const y = activeEl.offsetTop;
  const w = activeEl.offsetWidth;
  const h = activeEl.offsetHeight;

  if (w === 0 || h === 0) {
    indicator.style.opacity = '0';
    return;
  }

  if (!hasPositionedRef.current) {
    // Snap immediately on first paint so tabs never animate in from (0, 0).
    indicator.style.transition = 'none';
    indicator.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    indicator.style.width = `${w}px`;
    indicator.style.height = `${h}px`;
    indicator.style.opacity = '1';
    container.setAttribute('data-indicator-ready', 'true');
    hasPositionedRef.current = true;

    requestAnimationFrame(() => {
      indicator.style.transition = '';
    });
    return;
  }

  indicator.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  indicator.style.width = `${w}px`;
  indicator.style.height = `${h}px`;
  indicator.style.opacity = '1';
  container.setAttribute('data-indicator-ready', 'true');
}

/**
 * Tracks the active tab/segment element inside a relative container and positions
 * a GPU-composited sliding indicator element over it without React re-renders.
 */
export function useSlidingIndicator({
  containerRef,
  activeSelector,
  activeKey,
}: UseSlidingIndicatorOptions) {
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const hasPositionedRef = useRef(false);

  useLayoutEffect(() => {
    measureAndPositionIndicator(
      containerRef.current,
      indicatorRef.current,
      activeSelector,
      hasPositionedRef,
    );
  }, [containerRef, activeSelector, activeKey]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let rafId = 0;
    const scheduleSync = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        measureAndPositionIndicator(
          container,
          indicatorRef.current,
          activeSelector,
          hasPositionedRef,
        );
      });
    };

    const resizeObserver = new ResizeObserver(scheduleSync);
    resizeObserver.observe(container);
    Array.from(container.children).forEach((child) => {
      if (child !== indicatorRef.current) {
        resizeObserver.observe(child);
      }
    });

    const mutationObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'childList') {
          Array.from(container.children).forEach((child) => {
            if (child !== indicatorRef.current) {
              resizeObserver.observe(child);
            }
          });
        }
      }
      scheduleSync();
    });

    mutationObserver.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-state', 'aria-selected', 'aria-pressed', 'data-active'],
    });

    window.addEventListener('resize', scheduleSync);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', scheduleSync);
    };
  }, [containerRef, activeSelector]);

  return indicatorRef;
}
