"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import FadeIn from "@/components/animation/FadeIn";
import styles from "./tapuzina.module.css";
import usePlayback from "./usePlayback";

// The turn in clay, 60 pictures a second with motion blur. The bottle stands for a moment, it turns at the
// speed of the film, the cans rest, and it fades back.
const stand = 0.6;
const first = 28;             // the frame of the film it starts on, and the one it ends on
const last = 124;
const size = { width: 1584, height: 1232 };

export default function Turn({ children }: { children: ReactNode }) {
  const video = useRef<HTMLVideoElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  // null until the visitor presses the button. Until then it plays whenever it is on screen.
  const [intent, setIntent] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  usePlayback(video, intent);

  // Fetch it one screen early.
  useEffect(() => {
    const clip = video.current!;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      clip.preload = "auto";
    }, { rootMargin: "100% 0px" });
    near.observe(clip);
    return () => near.disconnect();
  }, []);

  // The frame of the film it is on.
  useEffect(() => {
    if (!playing) return;
    let raf = requestAnimationFrame(function count() {
      const frame = first + Math.floor((video.current!.currentTime - stand) * 25 + 0.01);
      counter.current!.textContent = String(Math.min(last, Math.max(first, frame)));
      raf = requestAnimationFrame(count);
    });
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  return (
    <FadeIn className={styles.clay}>
      <div className={styles.note}>{children}</div>
      <div className={styles.product}>
        <Image className={styles.set} src="/assets/tapuzina/set.webp" alt="" width={1936} height={620} unoptimized />
        <div className={styles.turn}>
          <Image src="/assets/tapuzina/clay.webp" alt="" {...size} unoptimized />
          <video
            ref={video} muted loop playsInline preload="none" {...size}
            aria-label="The turn from the ad in gray clay. A bottle spins into a can, and two more cans slide out from behind it."
            onPlaying={event => { event.currentTarget.style.opacity = "1"; }}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          >
            <source src="/assets/videos/tapuzina-clay.mp4" type="video/mp4" />
          </video>
        </div>
      </div>
      <button
        type="button" className={styles.counter} aria-label={playing ? "Pause the clay" : "Play the clay"}
        onClick={() => setIntent(!playing)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d={playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4 20 12 7 20Z"} />
        </svg>
        <span ref={counter} aria-hidden="true">{first}</span>
      </button>
    </FadeIn>
  );
}
