"use client";

import { useEffect } from "react";

function layoutTop(element: HTMLElement) {
  let top = 0;
  let ancestor: HTMLElement | null = element;
  while (ancestor) {
    top += ancestor.offsetTop;
    ancestor = ancestor.offsetParent as HTMLElement | null;
  }
  return top;
}

function easeProgress(value: number) {
  const progress = Math.max(0, Math.min(1, value));
  return progress * progress * (3 - 2 * progress);
}

export function LandingMotion() {
  useEffect(() => {
    const landing = document.querySelector("[data-aurpact-landing]");
    if (!landing) return;

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sideBySide = window.matchMedia("(min-width: 768px)");
    const targets = Array.from(landing.querySelectorAll<HTMLElement>("[data-landing-motion]"));
    const hero = landing.querySelector<HTMLElement>("#atas");
    const positions = targets.map(element => ({ element, split: element.parentElement?.classList.contains("landing-split"), top: 0, bottom: 0, entry: "", exit: "", travel: "" }));
    let frame = 0;
    let needsMeasure = true;

    function paint() {
      frame = 0;
      if (preference.matches) return;
      if (needsMeasure) {
        for (const item of positions) {
          const group = item.split && sideBySide.matches ? item.element.parentElement : null;
          item.top = layoutTop(group ?? item.element);
          item.bottom = item.top + item.element.offsetHeight;
        }
        needsMeasure = false;
      }

      const height = window.innerHeight;
      const scroll = window.scrollY;
      hero?.style.setProperty("--hero-scroll", easeProgress(scroll / (height * 0.72)).toFixed(3));
      for (const item of positions) {
        const viewportProgress = (scroll + height - item.top) / height;
        const entry = easeProgress(item.split ? (viewportProgress - 0.12) / 0.38 : viewportProgress / 0.46).toFixed(3);
        const exit = easeProgress((scroll + height * 0.14 - item.bottom) / (height * 0.26)).toFixed(3);
        if (entry !== item.entry) {
          item.element.style.setProperty("--landing-entry", entry);
          item.entry = entry;
        }
        if (exit !== item.exit) {
          item.element.style.setProperty("--landing-exit", exit);
          item.exit = exit;
        }
        if (item.element.dataset.landingMotion === "screen") {
          const travel = easeProgress((scroll + height - item.top) / (height + item.bottom - item.top)).toFixed(3);
          if (travel !== item.travel) {
            item.element.style.setProperty("--landing-travel-progress", travel);
            item.travel = travel;
          }
        }
      }
    }

    function schedule() {
      if (!preference.matches && !frame) frame = requestAnimationFrame(paint);
    }

    function measure() {
      needsMeasure = true;
      schedule();
    }

    const resize = new ResizeObserver(measure);
    resize.observe(landing);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure);
    preference.addEventListener("change", measure);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
      preference.removeEventListener("change", measure);
    };
  }, []);

  return null;
}
