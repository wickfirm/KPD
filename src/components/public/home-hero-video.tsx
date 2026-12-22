"use client";

import { useEffect, useRef } from "react";
import { t } from "@/lib/i18n";
import type { Locale } from "@/lib/locales";

/// The homepage hero's video. It plays on its own, in a loop, with no control:
/// the client asked (22 Dec 2026) that visitors cannot pause it. One kind of
/// visitor still gets a still picture: where the system asks for reduced
/// motion, the video is paused there, and plays again if that setting changes.
/// The markup is what the hero always rendered, so the page is the same before
/// the script runs.
export function HeroVideo({ video, image, locale }: { video: string; image?: string; locale: Locale }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      if (query.matches) element.pause();
      else if (element.paused) void element.play().catch(() => {});
    };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [video]);

  return <video ref={ref} src={video} poster={image || undefined} autoPlay muted loop playsInline preload="auto" aria-label={t(locale, "home.heroMedia")} />;
}
