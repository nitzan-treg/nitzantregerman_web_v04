"use client";

import Image from "next/image";
import { useEffect, useRef, type CSSProperties } from "react";
import FadeIn from "@/components/animation/FadeIn";
import styles from "./ProjectHero.module.css";

// Each release lives under its own immutable asset path. V3 IDs are stable.
const assets = "/assets/motion/v3-1";
type Art = {
  wide: string;
  small?: string;
  tint: string;
  mark?: string;
  motion?: {
    fallbackVideo: string;
    fps: number;
    maxPixels: { small: number; wide: number };
  };
};
export const projectArt: Partial<Record<string, Art>> = {
  "showreel-2025": { wide: "11", tint: "#f6c799" }, // Flipbook
  ntlib: { wide: "12", tint: "#a5d9d5" }, // Verdigris
  "peres-academy": { wide: "03", tint: "#eac6b0" }, // Rimlight
  "pelephone-5g": { wide: "24", tint: "#a5cdea" }, // Phase Shift
  "cellcom-fiber": { wide: "05", tint: "#d2bce9" }, // Threshold
  "tlv-hug": { // Afterlight
    wide: "01", tint: "#f5bc94", mark: "/assets/images/sidefx-banner.png",
  },
  "partner-fiber": { wide: "17", tint: "#b1e2d7" }, // Glissando
  whakatane: { wide: "08", tint: "#a2ddf5" }, // Aperture
  "meshek-tzuriel": { wide: "09", tint: "#c9cfb0" }, // Tousle
  "paz-charge": { wide: "40", tint: "#fff1a9" }, // Induction
};

type Runtime = {
  has(id: number): boolean;
  mount(host: HTMLElement, id: number, options: {
    hero: true;
    maxPixels: number;
    fps: number;
    onError: () => void;
  }): { destroy(): void };
};

declare global {
  interface Window { NTMotion?: Runtime }
}

const scripts = new Map<string, Promise<void>>();

function load(name: string) {
  const prior = scripts.get(name);
  if (prior) return prior;
  const pending = new Promise<void>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = `${assets}/${name}.js`;
    tag.onload = () => resolve();
    tag.onerror = () => {
      scripts.delete(name);
      tag.remove();
      reject(new Error("Could not load " + name));
    };
    document.head.appendChild(tag);
  });
  scripts.set(name, pending);
  return pending;
}

// A recording is requested only after the live scene is ruled out. The
// responsive still stays visible until the first frame actually plays.
function recordedMotion(host: HTMLElement, name: string, size: string) {
  const video = document.createElement("video");
  const source = document.createElement("source");
  source.type = "video/mp4";
  source.onerror = destroy;
  video.muted = video.defaultMuted = true;
  video.loop = video.playsInline = true;
  video.preload = "none";
  video.style.cssText = "display:block;width:100%;height:100%;object-fit:fill;pointer-events:none;opacity:0";
  video.onplaying = () => { video.style.opacity = "1"; };
  video.onerror = destroy;
  host.appendChild(video);

  let visible = false;
  const observer = window.IntersectionObserver && new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  function update() {
    if (!observer) {
      const rect = (host.parentElement ?? host).getBoundingClientRect();
      visible = rect.bottom > 0 && rect.top < window.innerHeight;
    }
    if (document.hidden || !visible) {
      video.pause();
    } else if (video.paused && video.isConnected) {
      if (!source.src) {
        source.src = `/assets/videos/${name}-${size}.mp4`;
        video.appendChild(source);
      }
      void video.play().catch(error => {
        // Scrolling away while play() is pending interrupts it normally.
        if (error.name !== "AbortError") destroy();
      });
    }
  }

  if (observer) observer.observe(host);
  else {
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }
  document.addEventListener("visibilitychange", update);

  function destroy() {
    observer?.disconnect();
    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
    document.removeEventListener("visibilitychange", update);
    video.onplaying = video.onerror = source.onerror = null;
    video.pause();
    source.remove();
    video.load();
    video.remove();
  }
  return { destroy };
}

function MotionLayer({ art }: { art: Art }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    const device = navigator as Navigator & {
      connection?: Partial<EventTarget> & { saveData?: boolean };
      deviceMemory?: number;
    };
    if (!host) return;
    const motion = art.motion;
    const memory = device.deviceMemory ?? 4;
    const canRender = memory > (motion?.fallbackVideo ? 2 : 1) &&
      window.WebGL2RenderingContext && window.ResizeObserver && window.IntersectionObserver;
    if (!canRender && !motion?.fallbackVideo) return;

    const small = matchMedia("(max-width: 767px)");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (!small.addEventListener) return;
    let generation = 0;
    let scene: ReturnType<Runtime["mount"]> | undefined;

    function stop() {
      generation++;
      scene?.destroy();
      scene = undefined;
    }

    // Keep the rendered WebP beneath the canvas during loading, GPU loss
    // and route crossfades. Cancel stale loads on navigation or rotation.
    const update = async () => {
      stop();
      if (reduced.matches || device.connection?.saveData) return;
      const token = generation;
      const name = small.matches ? art.small ?? art.wide : art.wide;
      const id = Number(name);
      const fallback = () => {
        if (token !== generation) return;
        stop();
        host.replaceChildren();
        if (motion?.fallbackVideo && !reduced.matches && !device.connection?.saveData) {
          scene = recordedMotion(host, motion.fallbackVideo, small.matches ? "small" : "wide");
        }
      };
      if (!canRender) return fallback();
      try {
        if (!window.NTMotion) await load("runtime");
        const runtime = window.NTMotion;
        if (token !== generation || !runtime) return fallback();
        if (!runtime.has(id)) await load(name);
        if (token !== generation || !runtime.has(id)) return fallback();
        const limited = small.matches || memory <= 2;
        const budget = motion?.maxPixels ?? { small: 360000, wide: 820000 };
        // The runtime can report a failure synchronously during mount().
        const onError = () => queueMicrotask(fallback);
        const live = runtime.mount(host, id, {
          hero: true,
          maxPixels: limited ? budget.small : budget.wide,
          fps: motion?.fps ?? (limited ? 30 : 60),
          onError,
        });
        if (motion?.fallbackVideo) host.addEventListener("webglcontextlost", onError, true);
        scene = {
          destroy() {
            host.removeEventListener("webglcontextlost", onError, true);
            live.destroy();
          },
        };
      } catch {
        fallback();
      }
    };
    let saving = device.connection?.saveData;
    const dataChanged = () => {
      if (saving === device.connection?.saveData) return;
      saving = device.connection?.saveData;
      void update();
    };
    if (motion) device.connection?.addEventListener?.("change", dataChanged);
    small.addEventListener("change", update);
    reduced.addEventListener("change", update);
    void update();
    return () => {
      if (motion) device.connection?.removeEventListener?.("change", dataChanged);
      small.removeEventListener("change", update);
      reduced.removeEventListener("change", update);
      stop();
    };
  }, [art]);
  return <div aria-hidden="true" className={styles.motion} ref={ref} />;
}

export default function ProjectHero({ art, title }: { art: Art; title: string }) {
  return (
    <header
      className={styles.header}
      style={{
        "--wide": `url("${assets}/${art.wide}-wide.webp")`,
        "--small": `url("${assets}/${art.small ?? art.wide}-small.webp")`,
        "--tint": art.tint,
      } as CSSProperties}
    >
      <MotionLayer art={art} />
      <FadeIn direction="up" delay={0.08} className={styles.heading}>
        {art.mark && (
          <Image src={art.mark} alt="" width={512} height={512}
            className="h-9 w-9 shrink-0 md:h-12 md:w-12" priority />
        )}
        <h1>{title}</h1>
      </FadeIn>
    </header>
  );
}
