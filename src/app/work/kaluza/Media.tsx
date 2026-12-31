"use client";

import Image from "next/image";
import {
  createContext, useContext, useEffect, useLayoutEffect, useRef, useState,
  type ReactNode, type RefObject,
} from "react";
import reel from "./behind-the-scenes.json";
import { studies, type Study } from "./studies";
import styles from "./studio.module.css";

function media(file: string) {
  if (file === "kaluza.mp4") return "/assets/videos/kaluza-film.mp4";
  if (file.endsWith(".mp4")) return "/assets/videos/kaluza-" + file.replaceAll("/", "-");
  return "/assets/kaluza/" + file;
}
const films = {
  kaluza: {
    title: "Kaluza film", file: "kaluza.mp4", poster: "edge.webp", seconds: 25,
    description: "A curled glass disc unfolds and multiplies into a cloud. The pieces gather into ribbons and twist into a spiral.",
  },
  research: {
    title: "behind-the-scenes film", file: "behind-the-scenes.mp4", poster: "behind-the-scenes.webp", ...reel,
    description: "Blue droplets join into a reflective surface. A numbered grid bends into a shell, then pale layers peel apart into two discs.",
  },
};
type FilmInfo = (typeof films)[keyof typeof films];
const MediaContext = createContext<{ open: (film: FilmInfo) => void; busy: boolean; autoplay: boolean } | null>(null);

function spokenTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = seconds % 60;
  return [
    hours && `${hours} hour${hours === 1 ? "" : "s"}`,
    minutes && `${minutes} minute${minutes === 1 ? "" : "s"}`,
    remainder && `${remainder} second${remainder === 1 ? "" : "s"}`,
  ].filter(Boolean).join(" ");
}

function Lightbox({ item, close }: { item: FilmInfo; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const movie = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useLayoutEffect(() => {
    const overlay = dialog.current!;
    const video = movie.current!;
    const trigger = document.activeElement;
    overlay.showModal();
    void video.play().catch(() => {});
    return () => {
      video.pause();
      overlay.close();
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-label={item.title}
      onCancel={close}
      onClick={event => { if (event.target === event.currentTarget) close(); }}
    >
      <button
        type="button"
        className={styles.screen}
        aria-label={`${playing ? "Pause" : "Play"} ${item.title}`}
        aria-describedby="film-description"
        onClick={() => {
          const video = movie.current!;
          if (video.paused) void video.play().catch(() => {});
          else video.pause();
        }}
        onKeyDown={event => {
          const video = movie.current!;
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            const step = event.key === "ArrowRight" ? 5 : -5;
            video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + step));
          } else if (event.key.toLowerCase() === "m") {
            video.muted = !video.muted;
          }
        }}
      >
        <video
          ref={movie} playsInline poster={media(item.poster)}
          onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
        >
          <source src={media(item.file)} type="video/mp4" />
        </video>
      </button>
      <p id="film-description" hidden>
        {item.description} Press Space to pause or resume, the left or right arrow to seek,
        M to toggle sound and Escape to close.
      </p>
      <button type="button" className={styles.close} aria-label="Close film" onClick={close}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 5 19 19M19 5 5 19" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
    </dialog>
  );
}

export function Studio({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<FilmInfo | null>(null);
  const article = useRef<HTMLElement>(null);
  const [autoplay, setAutoplay] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: { saveData: boolean } }).connection;
    const update = () => setAutoplay(!motion.matches && !connection?.saveData);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  // Make room for the artwork while scrolling down. Keep the site navigation
  // accessible on upward scroll, keyboard focus, and at the top of the window.
  useEffect(() => {
    const page = article.current!;
    let previous = window.scrollY;
    function scroll() {
      const y = Math.max(0, window.scrollY);
      if (y > 112 && Math.abs(y - previous) < 12) return;
      page.toggleAttribute("data-reading", y > 112 && y > previous);
      previous = y;
    }
    function reveal(event: PointerEvent) {
      if (event.pointerType === "mouse" && event.clientY < 24) page.removeAttribute("data-reading");
    }
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pointermove", reveal, { passive: true });
    return () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pointermove", reveal);
    };
  }, []);

  return (
    <article id="top" ref={article} className={styles.studio}>
      <MediaContext.Provider value={{ open: setSelection, busy: selection !== null, autoplay }}>
        {children}
        {selection && <Lightbox item={selection} close={() => setSelection(null)} />}
      </MediaContext.Provider>
    </article>
  );
}

// Keep the full film with sound opt-in. Inline clips play silently as they enter view.
function useVisiblePlayback(ref: RefObject<HTMLVideoElement | null>) {
  const { autoplay, busy } = useContext(MediaContext)!;
  const [intent, setIntent] = useState<boolean | null>(null);
  const enabled = (intent ?? autoplay) && !busy;

  useEffect(() => {
    const video = ref.current!;
    if (!enabled) return;
    let visible = false;
    function update() {
      video.autoplay = visible && !document.hidden;
      if (video.autoplay) void video.play().catch(() => {});
      else video.pause();
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(video);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      video.autoplay = false;
      video.pause();
    };
  }, [ref, enabled]);

  return () => {
    const video = ref.current!;
    setIntent(video.paused);
    // Keep a direct gesture available on devices that block autoplay.
    if (video.paused) void video.play().catch(() => {});
    else video.pause();
  };
}

export function Film({ name = "kaluza", study }: { name?: keyof typeof films; study?: Study["id"] }) {
  const { open } = useContext(MediaContext)!;
  const ref = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const toggle = useVisiblePlayback(ref);
  const short = studies.find(item => item.id === study);
  const film = short ? {
    title: short.title + " study",
    file: short.id + "-study.mp4",
    poster: short.id + "-study.webp",
    seconds: short.id === "flock" ? 28.5 : 30,
    description: short.description,
  } : films[name];
  return (
    <button
      type="button"
      className={styles.film}
      id={study && study + "-study"}
      data-preview={started || undefined}
      aria-label={`Open the ${film.title}, ${spokenTime(film.seconds)}`}
      aria-haspopup="dialog"
      aria-keyshortcuts="K"
      onKeyDown={event => {
        if (event.key.toLowerCase() === "k" && !event.repeat) toggle();
      }}
      onClick={event => {
        event.currentTarget.focus({ preventScroll: true });
        open(film);
      }}
    >
      <Image unoptimized preload={!study && name === "kaluza"} src={media(film.poster)} alt="" width={1920} height={1080} />
      <video ref={ref} aria-hidden="true" muted loop playsInline preload="none"
        onPlaying={() => setStarted(true)}>
        <source src={media("previews/" + film.file)} type="video/mp4" />
      </video>
    </button>
  );
}

export function Loop({ name, poster, label }: { name: string; poster: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const toggle = useVisiblePlayback(ref);

  return (
    <button type="button" className={styles.loop} aria-label={(playing ? "Pause " : "Play ") + label} onClick={toggle}>
      <video ref={ref} muted loop playsInline preload="none"
        poster={media(poster + ".webp")}
        onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}>
        <source src={media(name + ".mp4")} type="video/mp4" />
      </video>
    </button>
  );
}
