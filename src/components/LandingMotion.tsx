"use client";

import { useEffect } from "react";

export function LandingMotion() {
  useEffect(() => {
    const items = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (!items.length) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.setAttribute("data-reveal", "in"));
      return;
    }

    // Above-the-fold items animate in immediately with stagger
    const foldLimit = window.innerHeight * 0.95;
    let foldIdx = 0;
    const observeTargets: HTMLElement[] = [];

    for (const el of items) {
      const rect = el.getBoundingClientRect();
      if (rect.top < foldLimit) {
        const delay = foldIdx * 80;
        foldIdx += 1;
        el.style.transitionDelay = `${delay}ms`;
        requestAnimationFrame(() => el.setAttribute("data-reveal", "in"));
      } else {
        observeTargets.push(el);
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        let batch = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          el.style.transitionDelay = `${batch * 70}ms`;
          batch += 1;
          el.setAttribute("data-reveal", "in");
          observer.unobserve(el);
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
    );

    observeTargets.forEach((el) => observer.observe(el));

    // Safety net: ensure all elements settle visible if user jumps via anchor
    const onScroll = () => {
      for (const el of observeTargets) {
        if (el.getAttribute("data-reveal") === "in") continue;
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 1.05) {
          el.setAttribute("data-reveal", "in");
          observer.unobserve(el);
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return null;
}
