"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, MovieSources, trackFrames, useLoop, usePoster } from "./Media";

const shots = {
  site: "MAGNETAR",
  ascent: "Ascent",
  burn: "Ignition",
  dock: "Docking",
};
type Shot = keyof typeof shots;

// The two halves share a decoder and a timeline. The canvas only copies the
// upper pass. CSS exposes the portion determined by the native range input.
function Wipe({ shot }: { shot: Shot }) {
  const ref = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [split, setSplit] = useState(shot === "burn" ? 32 : 46);
  const name = "compare/" + shot;
  useLoop(ref, name);
  const poster = usePoster(ref, name + ".webp");
  const title = shots[shot];

  useEffect(() => {
    const video = ref.current!;
    const surface = canvas.current!;
    const ctx = surface.getContext("2d");
    if (!ctx) return;
    return trackFrames(video, () => {
      const w = video.videoWidth;
      const h = video.videoHeight / 2;
      if (!w || !h) return;
      ctx.drawImage(video, 0, 0, w, h, 0, 0, surface.width, surface.height);
    });
  }, []);

  return (
    <>
      <div className="ms-wipe">
        <video ref={ref} aria-hidden="true" poster={poster} muted playsInline loop preload="none">
          <MovieSources name={name} />
        </video>
        <canvas ref={canvas} width="1280" height="720" aria-hidden="true" style={{
          clipPath: "inset(0 " + (100 - split) + "% 0 0)",
          backgroundImage: poster ? 'url("' + poster + '")' : undefined,
        }} />
        <span className="ms-line" style={{ left: split + "%" }}><span><Icon name="drag" /></span></span>
        <input type="range" min="0" max="100" step="1" value={split}
          aria-label={"Compare " + title + " previs with the finished render"}
          aria-valuetext={split + "% previs, " + (100 - split) + "% finished render"}
          onChange={(event) => setSplit(event.currentTarget.valueAsNumber)} />
      </div>
      <div className="ms-wipe-controls">
        <button onClick={() => setSplit(100)}>Previs</button>
        <button onClick={() => setSplit(0)}>Final render</button>
      </div>
    </>
  );
}

export default function Compare() {
  const [shot, setShot] = useState<Shot>("ascent");
  return (
    <section className="ms-compare" aria-label="Shot comparisons">
      <div className="cut-shots" role="group" aria-label="Choose a shot">
        {(Object.keys(shots) as Shot[]).map(id => (
          <button key={id} aria-pressed={shot === id} onClick={() => setShot(id)}>
            {shots[id]}
          </button>
        ))}
      </div>
      <Wipe key={shot} shot={shot} />
    </section>
  );
}
