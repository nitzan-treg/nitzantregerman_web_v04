"use client";

import Image from "next/image";
import {
  useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject,
} from "react";

export const media = (name: string) => name.endsWith(".mp4")
  ? "/assets/videos/moonshot-" + name.replaceAll("/", "-")
  : "/assets/moonshot/" + name;

// Let the browser choose one source before playback. The full-size file is
// also a fallback if the smaller rendition cannot be loaded.
const phone = "(max-width: 850px)";
export function MovieSources({ name }: { name: string }) {
  return (
    <>
      <source media={phone} src={media(name + "-mobile.mp4")} type="video/mp4" />
      <source src={media(name + ".mp4")} type="video/mp4" />
    </>
  );
}

// Video preload="none" still fetches every poster on the page. Give the
// opening image priority and defer the rest until just before they enter.
export function usePoster(ref: RefObject<HTMLElement | null>, src: string, eager = false) {
  const [ready, setReady] = useState(eager);
  useEffect(() => {
    if (ready || !ref.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setReady(true);
    }, { rootMargin: "600px 0px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ready, ref]);
  return ready ? media(src) : undefined;
}

// A chapter can be selected before the full film has loaded.
const waiting = new WeakMap<HTMLVideoElement, number>();
export function seekTo(video: HTMLVideoElement, seconds: number) {
  if (video.readyState >= 1) {
    video.currentTime = seconds;
    return;
  }
  const first = !waiting.has(video);
  waiting.set(video, seconds);
  if (!first) return;
  video.addEventListener("loadedmetadata", () => {
    video.currentTime = waiting.get(video) ?? seconds;
    waiting.delete(video);
  }, { once: true });
  video.preload = "auto";
  if (video.networkState !== video.NETWORK_LOADING) video.load();
}

// Draw the comparison and launch studies when a new frame is available.
export function trackFrames(video: HTMLVideoElement, onFrame: () => void) {
  let id = 0;
  function current() {
    if (!video.seeking && video.readyState >= 2) onFrame();
  }
  const tick = () => {
    current();
    if (video.paused) return;
    id = video.requestVideoFrameCallback ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
  };
  function stop() {
    if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(id);
    else cancelAnimationFrame(id);
  }
  const start = () => { stop(); tick(); };
  video.addEventListener("playing", start);
  video.addEventListener("pause", stop);
  video.addEventListener("loadeddata", current);
  video.addEventListener("seeked", current);
  if (!video.paused) start();
  return () => {
    stop();
    video.removeEventListener("playing", start);
    video.removeEventListener("pause", stop);
    video.removeEventListener("loadeddata", current);
    video.removeEventListener("seeked", current);
  };
}

export function Icon({ name }: { name: "play" | "close" | "prev" | "expand" | "drag" | "arrow" }) {
  const paths = {
    close: "M5 5L19 19M19 5L5 19",
    prev: "M21 12H3m7-7-7 7 7 7",
    expand: "M2 12h20M12 2v20",
    drag: "m8 8-4 4 4 4m8-8 4 4-4 4",
    arrow: "M5 19 19 5M5 5h14v14",
  };
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
      {name === "play" ? <path fill="currentColor" d="M6 3.5v17L21 12Z" /> :
        <path d={paths[name]} stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

export function Still({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  return <Image src={media(src)} alt={alt} width={1600} height={900} unoptimized
    loading={eager ? "eager" : "lazy"} className="ms-still" />;
}

export function Overlay({ label, close, children }: {
  label: string; close: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const returnTo = document.activeElement;
    el.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.dispatchEvent(new Event("moonshot:overlay"));
    return () => {
      el.close();
      document.body.style.overflow = before;
      if (returnTo instanceof HTMLElement) returnTo.focus({ preventScroll: true });
      document.dispatchEvent(new Event("moonshot:overlay"));
    };
  }, []);
  return (
    <dialog ref={ref} className="ms-overlay" aria-label={label}
      onCancel={close} onClick={(event) => { if (event.target === ref.current) close(); }}>
      <button className="ms-close" aria-label="Close" onClick={close}><Icon name="close" /></button>
      {children}
    </dialog>
  );
}

const chapters = [
  [0, "Opening"], [15.7, "MAGNETAR"], [27, "ION"], [42, "Launch"], [67.15, "Orbit"],
  [96.9, "Delivery"], [122.8, "The Moon"],
] as const;

function Player({ close }: { close: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const video = ref.current!;
    void video.play().catch(() => { /* Native Play remains available. */ });
    return () => video.pause();
  }, []);
  return (
    <Overlay label="Delivering Space, full film" close={close}>
      <div className="ms-player">
        <div className="ms-player-heading"><span>Moonshot / Delivering Space</span><span>02:13</span></div>
        <video ref={ref} controls playsInline aria-label="Delivering Space"
          poster={media(matchMedia(phone).matches ? "horizon-mobile.webp" : "horizon.jpg")}
          onTimeUpdate={({ currentTarget }) => setCurrent(currentTarget.currentTime)}>
          <MovieSources name="delivering-space" />
        </video>
        <div className="ms-chapters" role="group" aria-label="Jump to a scene">
          {chapters.map(([t, title], i) => (
            <button key={title} aria-current={current >= t && current < (chapters[i + 1]?.[0] ?? Infinity) ? "true" : undefined}
              onClick={() => {
                const video = ref.current!;
                seekTo(video, t);
                void video.play().catch(() => {});
              }}>{title}</button>
          ))}
        </div>
      </div>
    </Overlay>
  );
}

export function FilmButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="ms-poster" aria-label="Watch Delivering Space, 2 minutes 13 seconds"
        aria-haspopup="dialog" onClick={e => {
          e.currentTarget.focus({ preventScroll: true });
          setOpen(true);
        }}>
        <picture>
          <source media={phone} srcSet={media("horizon-mobile.webp")} />
          <Image src={media("horizon.jpg")} alt="" width={1920} height={1080}
            loading="eager" fetchPriority="high" unoptimized className="ms-still" />
        </picture>
        <span className="ms-play-label">
          <span className="ms-round"><Icon name="play" /></span>
          Delivering Space
          <span className="ms-time">02:13</span>
        </span>
      </button>
      {open && <Player close={() => setOpen(false)} />}
    </>
  );
}

// Only run visible previews while the page is active and no viewer is open.
export function useLoop(ref: RefObject<HTMLVideoElement | null>, name: string) {
  useEffect(() => {
    const video = ref.current!;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    let visible = false;
    const update = () => {
      if (visible && !motion.matches && !saveData && !document.hidden && !document.querySelector(".ms-overlay[open]")) {
        void video.play().catch(() => {});
      } else video.pause();
    };
    // The wipe and launch videos are oversized inside their visible frames.
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.05;
      update();
    }, { threshold: 0.05 });
    observer.observe(video.closest(".ms-loop, .ms-wipe") ?? video);
    const pause = () => {
      // Some WebKit decoders pause when the native loop seeks back to zero.
      if (video.loop && video.seeking && video.currentTime < .1) update();
    };
    video.addEventListener("pause", pause);
    motion.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    document.addEventListener("moonshot:overlay", update);
    // An iPhone in Low Power Mode only starts a video during a tap.
    document.addEventListener("touchend", update);
    return () => {
      observer.disconnect();
      video.removeEventListener("pause", pause);
      video.pause();
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
      document.removeEventListener("moonshot:overlay", update);
      document.removeEventListener("touchend", update);
    };
  }, [ref, name]);
}

export function Loop({ name, label, videoRef }: {
  name: string; label: string; videoRef?: RefObject<HTMLVideoElement | null>;
}) {
  const ownRef = useRef<HTMLVideoElement>(null);
  const ref = videoRef ?? ownRef;
  useLoop(ref, name);
  const poster = usePoster(ref, name.replace(/^shots\//, "frame/") + ".webp");
  return (
    <div className="ms-loop">
      <video key={name} ref={ref} muted playsInline loop preload="none" aria-label={label} poster={poster}>
        {name.startsWith("studio/") ? <source src={media(name + ".mp4")} type="video/mp4" /> : <MovieSources name={name} />}
      </video>
    </div>
  );
}
