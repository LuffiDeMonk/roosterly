/**
 * Global capture-phase scroll listener to automatically activate
 * `.scrollbar-on-scroll` elements while scrolling and hide them when scrolling stops.
 */
if (typeof window !== "undefined") {
  const scrollTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

  window.addEventListener(
    "scroll",
    (e) => {
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.classList.contains("scrollbar-on-scroll") ||
          target.hasAttribute("data-auto-scrollbar"))
      ) {
        target.setAttribute("data-scrolling", "true");
        const existingTimer = scrollTimers.get(target);
        if (existingTimer) {
          clearTimeout(existingTimer);
        }
        const timer = setTimeout(() => {
          target.removeAttribute("data-scrolling");
          scrollTimers.delete(target);
        }, 800);
        scrollTimers.set(target, timer);
      }
    },
    { capture: true, passive: true }
  );
}

export {};
