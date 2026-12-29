"use client";

import { useEffect, useRef } from "react";

export default function ThumbnailLoop({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;

    // Start at the opening shot when the card scrolls into view, even on touch screens.
    function update() {
      if (visible && !document.hidden && !reduced.matches) {
        void video.play().catch(() => { /* Keep the poster if autoplay is blocked. */ });
      } else {
        video.pause();
        if (reduced.matches && video.readyState > 0) video.load();
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.15;
      update();
    }, { threshold: 0.15 });
    observer.observe(video);
    reduced.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
      video.pause();
    };
  }, [src]);

  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      preload="none"
      muted
      playsInline
      loop
      aria-hidden="true"
      className="absolute inset-0 h-full w-full object-cover"
    />
  );
}
