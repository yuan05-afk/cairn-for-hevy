"use client";
import { useEffect } from "react";

const ease = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
let stop = () => {};
/** Carries the page to a place instead of jumping there. Any touch, wheel or key takes over at once. */
export function glide(to: () => number) {
  stop();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return scrollTo({ top: to(), behavior: "instant" });
  const from = scrollY, far = Math.abs(to() - from), time = Math.min(2600, 700 + (far / innerHeight) * 480), start = performance.now();
  let frame = 0; const hands = ["wheel", "touchstart", "keydown", "pointerdown"];
  stop = () => { cancelAnimationFrame(frame); hands.forEach((h) => removeEventListener(h, stop)); stop = () => {}; };
  hands.forEach((h) => addEventListener(h, stop, { passive: true }));
  const step = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - start) / time));
    scrollTo({ top: from + (to() - from) * ease(t), behavior: "instant" });
    if (t < 1) frame = requestAnimationFrame(step); else stop();
  };
  frame = requestAnimationFrame(step);
}
const placeOf = (el: Element) => () => Math.min(document.documentElement.scrollHeight - innerHeight, el.getBoundingClientRect().top + scrollY);
function go(id: string) {
  const el = document.getElementById(id); if (!el) return false;
  glide(placeOf(el)); history.pushState(null, "", `#${id}`);
  el.setAttribute("tabindex", "-1"); el.focus({ preventScroll: true }); return true;
}

/** Every link to a place on the same page glides. `/?show=how` starts at the top and then goes there. */
export function Glide() {
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a[href]");
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const href = a.getAttribute("href")!;
      if (href.startsWith("#") && href.length > 1) { if (go(href.slice(1))) e.preventDefault(); }
      else if (href === "/" && document.querySelector("main.landing")) { e.preventDefault(); history.replaceState(null, "", "/"); glide(() => 0); }
    };
    document.addEventListener("click", click);
    const show = new URLSearchParams(location.search).get("show");
    const later = show ? setTimeout(() => { history.replaceState(null, "", "/"); go(show); }, 700) : undefined;
    return () => { document.removeEventListener("click", click); clearTimeout(later); stop(); };
  }, []);
  return null;
}
