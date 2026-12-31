"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import FadeIn from "@/components/animation/FadeIn";
import styles from "./tapuzina.module.css";
import usePlayback from "./usePlayback";

// The voice-over in English. `at` is the second each phrase starts.
const script = [
  { at: 0.8, text: "Ladies and gentlefruit," },
  { at: 2.12, text: "a turnaround!" },
  { at: 3.04, text: "Tapuzina, now in a can." },
  { at: 4.52, text: "It’s what I feel like." },
];

export default function Film({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLVideoElement>(null);
  // null until the visitor presses play or pause. Until then the film follows the scroll.
  const [intent, setIntent] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const [line, setLine] = useState(-1);

  usePlayback(ref, intent);

  useEffect(() => {
    if (!playing) return;
    const video = ref.current!;
    let frame = requestAnimationFrame(function follow() {
      setLine(script.findLastIndex(part => video.currentTime >= part.at));
      frame = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  function toggleSound() {
    const video = ref.current!;
    video.muted = sound;
    setSound(!sound);
    if (sound) return;
    video.currentTime = 0;
    setIntent(true);
  }

  return (
    <div className={styles.film}>
      <FadeIn className={styles.frame}>
        <video
          ref={ref} muted loop playsInline preload="metadata"
          poster="/assets/tapuzina/film.webp" width={1080} height={1920}
          aria-label="The Tapuzina ad. A bottle of orange drink spins into a can, then grape and lemon-mint cans slide out from behind it."
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        >
          <source src="/assets/videos/tapuzina-film.mp4" type="video/mp4" />
        </video>
        <div className={styles.controls}>
          <button type="button" aria-label={playing ? "Pause the film" : "Play the film"} onClick={() => setIntent(!playing)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
              <path d={playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4 20 12 7 20Z"} />
            </svg>
          </button>
          <button type="button" aria-pressed={sound} onClick={toggleSound}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M3 9.5v5h3.6L12 19V5L6.6 9.5Z" fill="currentColor" strokeLinejoin="round" />
              <path d={sound ? "M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.3a8 8 0 0 1 0 11.4" : "m16 9.5 5 5m0-5-5 5"} />
            </svg>
            Sound
          </button>
        </div>
      </FadeIn>
      <div>
        <FadeIn delay={0.1}>
          <p className={styles.script} data-playing={playing || undefined}>
            {script.map(({ text }, i) => (
              <span key={text} data-spoken={i === line || undefined}>{text} </span>
            ))}
          </p>
        </FadeIn>
        {children}
      </div>
    </div>
  );
}
