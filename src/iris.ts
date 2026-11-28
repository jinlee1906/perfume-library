// The iris: the old screen closes on the point that was clicked, like the iris of a silent film,
// then the new page's lights come up (styles: html.iris in styles.css). Used by "enter" on the
// gate and by the main tabs.

import type { MouseEvent } from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "react-router";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/** An onClick for a link to `to` that goes there through the iris. */
export function useIris() {
  const navigate = useNavigate();
  return (to: string) => (event: MouseEvent) => {
    // New tabs, modified clicks and reduced motion: let the link work as usual.
    if (!document.startViewTransition || reducedMotion.matches) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const root = document.documentElement;
    root.style.setProperty("--iris-x", `${event.clientX || window.innerWidth / 2}px`);
    root.style.setProperty("--iris-y", `${event.clientY || window.innerHeight / 2}px`);
    root.classList.add("iris");
    const transition = document.startViewTransition(() => flushSync(() => navigate(to)));
    transition.finished.finally(() => root.classList.remove("iris"));
  };
}
