"use client";

import { useEffect, useRef, useState } from "react";
import { frameBoundary, Icon, media, seekFrame, trackFrames, useLoop, usePoster } from "./Media";

const shots = {
  site: "MAGNETAR",
  ascent: "Ascent",
  burn: "Ignition",
  dock: "Docking",
  moon: "Moon",
};
type Shot = keyof typeof shots;
// Frame counts and poster frames for the paired, 24 fps video files.
const timings: Record<Shot, [number, number]> = {
  site: [273, 35], ascent: [173, 9], burn: [101, 52], dock: [93, 47], moon: [169, 110],
};

// The two halves share a decoder and a timeline. The canvas only copies the
// upper pass. CSS exposes the portion determined by the native range input.
function Wipe({ shot }: { shot: Shot }) {
  const ref = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scrubber = useRef<HTMLInputElement>(null);
  const [split, setSplit] = useState(shot === "burn" ? 32 : 46);
  const name = "compare/" + shot;
  const { playing, toggle, pause } = useLoop(ref, name);
  const poster = usePoster(ref, name + ".webp");
  const title = shots[shot];
  const [count, posterFrame] = timings[shot];

  useEffect(() => {
    const video = ref.current!;
    const surface = canvas.current!;
    const timeline = scrubber.current!;
    const ctx = surface.getContext("2d");
    if (!ctx) return;
    return trackFrames(video, index => {
      const w = video.videoWidth;
      const h = video.videoHeight / 2;
      if (!w || !h) return;
      ctx.drawImage(video, 0, 0, w, h, 0, 0, surface.width, surface.height);
      // While scrubbing, the control itself owns the position. A delayed
      // seek event for a previous frame must not move the handle backwards.
      if (video.paused) return;
      const sample = Math.min(count - 1, index);
      timeline.valueAsNumber = sample;
      timeline.setAttribute("aria-valuetext", "Frame " + (sample + 1) + " of " + count);
    });
  }, [count]);

  function seek(frame: number) {
    pause();
    const video = ref.current!;
    scrubber.current!.setAttribute("aria-valuetext", "Frame " + (frame + 1) + " of " + count);
    seekFrame(video, frame);
  }

  return (
    <>
      <div className="ms-wipe">
        <video ref={ref} src={media(name + ".mp4")} aria-hidden="true" poster={poster}
          muted playsInline loop preload="none" />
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
        <div className="ms-scrub">
          <button className="ms-play-text" onClick={toggle} aria-label={(playing ? "Pause" : "Play") + " comparison"}>
            <Icon name={playing ? "pause" : "play"} /> {playing ? "Pause" : "Play"}
          </button>
          <input ref={scrubber} type="range" min="0" max={count - 1} step="1"
            aria-label={"Scrub through " + title} defaultValue={posterFrame}
            onPointerDown={pause} onKeyDown={event => frameBoundary(event, seek)}
            onInput={event => seek(event.currentTarget.valueAsNumber)} />
        </div>
        <button onClick={() => setSplit(0)}>Final<span> render</span></button>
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
