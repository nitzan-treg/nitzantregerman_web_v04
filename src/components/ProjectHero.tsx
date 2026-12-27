"use client";

import Image from "next/image";
import { useEffect, useRef, type CSSProperties } from "react";
import FadeIn from "@/components/animation/FadeIn";
import styles from "./ProjectHero.module.css";

// Each release lives under its own immutable asset path. V3 IDs are stable.
const assets = "/assets/motion/v3-1";
type Art = { wide: string; small?: string; tint: string; mark?: string };
export const projectArt: Partial<Record<string, Art>> = {
  "showreel-2025": { wide: "11", tint: "#f6c799" }, // Flipbook
  ntlib: { wide: "12", tint: "#a5d9d5" }, // Verdigris
  "peres-academy": { wide: "03", tint: "#eac6b0" }, // Rimlight
  "pelephone-5g": { wide: "24", tint: "#a5cdea" }, // Phase Shift
  "cellcom-fiber": { wide: "05", tint: "#d2bce9" }, // Threshold
  "tlv-hug": { // Handshake / Undertow
    wide: "16", small: "26", tint: "#fac5b7", mark: "/assets/images/sidefx-banner.png",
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

function MotionLayer({ art }: { art: Art }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    const device = navigator as Navigator & {
      connection?: { saveData?: boolean };
      deviceMemory?: number;
    };
    if (!host || device.connection?.saveData || (device.deviceMemory ?? 4) <= 1 ||
        !window.WebGL2RenderingContext || !window.ResizeObserver || !window.IntersectionObserver) return;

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
      if (reduced.matches) return;
      const token = generation;
      const name = small.matches ? art.small ?? art.wide : art.wide;
      const id = Number(name);
      try {
        if (!window.NTMotion) await load("runtime");
        const runtime = window.NTMotion;
        if (token !== generation || !runtime) return;
        if (!runtime.has(id)) await load(name);
        if (token !== generation || !runtime.has(id)) return;
        const limited = small.matches || (device.deviceMemory ?? 4) <= 2;
        scene = runtime.mount(host, id, {
          hero: true,
          maxPixels: limited ? 360000 : 820000,
          fps: limited ? 30 : 60,
          onError: () => queueMicrotask(() => {
            if (token === generation) stop();
          }),
        });
      } catch {
        // A blocked script or unavailable GPU leaves the project still intact.
        if (token === generation) host.replaceChildren();
      }
    };
    small.addEventListener("change", update);
    reduced.addEventListener("change", update);
    void update();
    return () => {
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
