"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { media, trackFrames, useLoop, usePoster } from "./Media";

// Tile numbers refer to the original 3 × 3 poster, independent of slide order.
const studies = [
  { name: "Blender previs", tile: 0 },
  { name: "Launch previs", tile: 1 },
  { name: "Evening light", tile: 4 },
  { name: "Cloud study", tile: 5 },
  { name: "Environment pass", tile: 6 },
  { name: "First composite", tile: 7 },
  { name: "Final render", tile: 8 },
];
const count = studies.length;

// Shift the boundaries between versions. The road, trees and horizon always
// stay in film coordinates. The resting layout matches the breakdown slide.
function edges(selected: number | null) {
  const thin = (selected === null ? .584 : .216) / (count - 1);
  const wide = selected ?? count - 1;
  return Array.from({ length: count + 1 }, (_, i) =>
    i <= wide ? i * thin : 1 - (count - i) * thin);
}

function useSkyFrames(selected: number | null) {
  // Choose once per visit, before giving the decoder a URL. This keeps a
  // phone from fetching the desktop source during hydration or on rotation.
  const [asset] = useState(() => typeof window !== "undefined" && matchMedia("(max-width: 850px)").matches
    ? "launch-site/versions-small" : "launch-site/versions");
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const boundaries = useRef(edges(null));
  const moveTo = useRef<(index: number | null) => void>(() => {});
  const poster = usePoster(canvas, asset.replace("versions", "studies") + ".webp");
  const src = poster ? media(asset + ".mp4") : undefined;
  useLoop(video, src ?? "");

  useEffect(() => {
    const element = video.current!;
    const surface = canvas.current!;
    const ctx = surface.getContext("2d", { alpha: false });
    if (!ctx || !poster) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const photo = new Image();
    let raf = 0;
    let failed = false;
    let posterReady = false;
    // Match the decoded tile so phones don't upscale and then downsample
    // the entire frame on every paint.
    const small = asset.endsWith("-small");
    surface.width = small ? 640 : 1280;
    surface.height = small ? 360 : 720;
    const width = surface.width, height = surface.height;

    // The 60 fps video contains only the first and last rows of the poster.
    let paintedStills: number[] | undefined;
    function draw() {
      // Two strips always come from the poster. Don't paint a partial frame.
      if (!ctx || !posterReady) return;
      const live = !failed && element.readyState >= 2 && element.videoWidth > 0 &&
        (element.currentTime > 0 || !element.paused);
      if (!live && !photo.naturalWidth) return;
      // WebKit can pad the movie to a hardware-aligned frame. Crop the padding
      // once, before slicing the rows, to keep the horizon in register.
      const scale = Math.min(element.videoWidth / (3 * width), element.videoHeight / (2 * height));
      const offsetX = (element.videoWidth - width * 3 * scale) / 2;
      const offsetY = (element.videoHeight - height * 2 * scale) / 2;
      const photoScale = photo.naturalWidth / (3 * width);
      const cuts = boundaries.current;
      ctx.fillStyle = "#0d0d14";
      for (let i = 0; i < count; i++) {
        const { tile } = studies[i];
        const row = Math.floor(tile / 3);
        const still = row === 1;
        if (still && paintedStills === cuts) continue;
        const x = Math.round(cuts[i] * width);
        const size = Math.round(cuts[i + 1] * width) - x;
        const left = (tile % 3) * width + x;
        if (live && !still) {
          const top = row === 0 ? 0 : height;
          ctx.drawImage(element, offsetX + left * scale, offsetY + top * scale,
            size * scale, height * scale, x, 0, size, height);
        } else if (photoScale) {
          const top = row * height;
          ctx.drawImage(photo, left * photoScale, top * photoScale,
            size * photoScale, height * photoScale, x, 0, size, height);
        }
        if (i) ctx.fillRect(x, 0, small ? 1.5 : 3, height);
      }
      if (photoScale) paintedStills = cuts;
    }

    moveTo.current = index => {
      cancelAnimationFrame(raf);
      const from = boundaries.current, to = edges(index);
      const start = performance.now();
      function tick(now: number) {
        const t = motion.matches ? 1 : Math.min(1, Math.max(0, now - start) / 375);
        boundaries.current = to.map((v,i) => v + (from[i] - v) * (1 - t) ** 3);
        draw();
        raf = t < 1 ? requestAnimationFrame(tick) : 0;
      }
      raf = requestAnimationFrame(tick);
    };
    photo.onload = () => { posterReady = true; draw(); };
    photo.onerror = () => {
      photo.onerror = null;
      photo.src = media(asset + ".webp");
    };
    photo.src = poster;
    // While the strip boundaries animate, tick already draws the latest frame.
    const stop = trackFrames(element, () => { if (!raf) draw(); });
    function fallback() { failed = true; draw(); }
    // A loading error is reported on the <source> inside the video.
    element.addEventListener("error", fallback, true);
    draw();
    return () => {
      photo.onload = null;
      photo.onerror = null;
      element.removeEventListener("error", fallback, true);
      cancelAnimationFrame(raf);
      stop();
    };
  }, [asset, poster]);

  useEffect(() => { moveTo.current(selected); }, [selected, poster]);
  return { video, src, canvas, boundaries };
}

export default function Skies() {
  const [selected, select] = useState<number | null>(null);
  const { video, src, canvas, boundaries } = useSkyFrames(selected);
  const active = selected ?? count - 1;
  const drag = useRef<number | null>(null);
  const origin = useRef<{ x: number; index: number } | null>(null);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(.99999, (event.clientX - box.left) / box.width));
    // At either edge the next full sweep should cover the versions evenly,
    // including when the cursor originally arrived from above the middle.
    if (x < .025 || x > .975) {
      origin.current = { x: .5, index: (count - 1) / 2 };
      select(x < .5 ? 0 : count - 1);
      return;
    }
    // Start on the strip actually under the pointer. Measure the rest of this
    // sweep from that point, independent of the boundaries moving beneath it.
    if (!origin.current) {
      const index = boundaries.current.findIndex(edge => edge > x) - 1;
      origin.current = { x, index };
      select(index);
      return;
    }
    const anchor = origin.current;
    const mid = anchor.index + .5;
    const position = x < anchor.x
      ? mid * x / anchor.x
      : mid + (count - mid) * (x - anchor.x) / (1 - anchor.x);
    // Ignore tiny reversals near a boundary.
    if (position < active - .055 || position > active + 1.055) select(Math.floor(position));
  }

  function reset() {
    origin.current = null;
    select(null);
  }

  return (
    <figure className="cut-sky">
      <div className="ms-loop" onPointerLeave={e => { if (e.pointerType === "mouse") reset(); }}>
        <video ref={video} muted loop playsInline aria-hidden="true" preload="none">
          {src && <source src={src} type="video/mp4" />}
        </video>
        <canvas ref={canvas} width={1280} height={720} role="img"
          aria-label="The same view along the launch site, from the first Blender animation to the final sunset"
          onPointerDown={e => {
            if (e.pointerType === "mouse") return;
            drag.current = e.pointerId;
            origin.current = null;
            e.currentTarget.setPointerCapture(e.pointerId);
            point(e);
          }}
          onPointerMove={e => {
            if (e.pointerType === "mouse" || drag.current === e.pointerId) point(e);
          }}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; reset(); }} />
      </div>
      <figcaption>
        <span><span className="cut-count">0{active + 1}</span>{studies[active].name}</span>
        <div className="cut-steps" role="group" aria-label="Launch site versions"
          onKeyDown={e => {
            const buttons = Array.from(e.currentTarget.querySelectorAll("button"));
            const current = buttons.indexOf(e.target as HTMLButtonElement);
            if (e.key === "Escape") { buttons[count - 1].focus(); reset(); return; }
            const index = ["ArrowRight","ArrowDown"].includes(e.key) ? Math.min(count - 1, current + 1) :
              ["ArrowLeft","ArrowUp"].includes(e.key) ? Math.max(0, current - 1) :
              e.key === "Home" ? 0 : e.key === "End" ? count - 1 : -1;
            if (index < 0) return;
            e.preventDefault();
            buttons[index].focus();
            select(index);
          }}>
          {studies.map(({ name }, i) => (
            <button key={name} aria-label={"Version " + (i + 1) + ", " + name} aria-pressed={i === active}
              onClick={() => select(i)} onFocus={() => select(i)}
              onPointerEnter={e => { if (e.pointerType === "mouse") select(i); }} />
          ))}
        </div>
      </figcaption>
    </figure>
  );
}
