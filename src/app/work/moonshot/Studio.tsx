"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import FadeIn from "@/components/animation/FadeIn";
import { Icon, Loop, media, Overlay, Still } from "./Media";

const featured = [
  { id: "ion", title: "ION", alt: "ION in profile with a black satin hull and silver engine bell", motion: "ION turning under the studio lights" },
  { id: "bell", title: "Engine bell", alt: "Fine concentric lines inside the engine bell", motion: "A close pass over the brushed metal engine bell" },
  { id: "nose", title: "Docking plate", alt: "Two gold fittings set into the silver docking plate", motion: "A wipe from the clay render to the finished docking plate" },
  { id: "shell", title: "Capsule", alt: "The silver launch capsule in profile", motion: "The two halves of the capsule opening around ION" },
];
const studies: { id: string; title: string; alt: string; motion?: string }[] = [
  ...featured,
  { id: "rim", title: "Rear cap", alt: "A ribbed dark rim beside the recessed Moonshot wordmark" },
  { id: "tip", title: "Nose cone", alt: "The join between the black nose and brushed silver shell" },
  { id: "plasma", title: "Plasma study", alt: "A blue and violet glow wrapping around the nose of the capsule" },
  { id: "open", title: "Capsule separation", alt: "An exploded view of the two halves of the shell and the spacecraft inside" },
];

type Selection = { index: number; preview?: { time: number; paused: boolean } };

function StudioTile({ index, open }: {
  index: number; open: (event: MouseEvent<HTMLButtonElement>, selection: Selection) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const study = featured[index];
  const profile = study.id === "ion" || study.id === "shell";
  function expand(event: MouseEvent<HTMLButtonElement>) {
    // Carry a paused detail or a playing camera move into the HD viewer.
    const clip = videoRef.current;
    open(event, { index,
      preview: clip ? { time: clip.currentTime, paused: clip.paused } : undefined });
  }
  return (
    <div className={profile ? "studio-profile" : "studio-macro"}>
      {!profile && <Loop name={"studio/" + study.id + "-small"} label={study.motion} videoRef={videoRef} showToggle={false} />}
      <button className="studio-open" aria-haspopup="dialog"
        aria-label={"Enlarge " + study.title} onClick={expand}>
        {profile && <Still src={"studio/" + study.id + ".webp"} alt={study.alt} />}
        <span className="ms-plus"><Icon name="expand" /></span>
      </button>
    </div>
  );
}

function StudioClip({ id, label, preview }: {
  id: string; label: string; preview: Selection["preview"];
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const clip = ref.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!reduced.matches && !preview?.paused) void clip.play().catch(() => {});
    const stop = () => { if (reduced.matches) clip.pause(); };
    reduced.addEventListener("change", stop);
    return () => reduced.removeEventListener("change", stop);
  }, [preview]);

  function toggle() {
    const clip = ref.current!;
    if (clip.paused) void clip.play().catch(() => {});
    else clip.pause();
  }

  return (
    <button type="button" className="studio-media" onClick={toggle}
      aria-label={(playing ? "Pause " : "Play ") + label}>
      <video ref={ref} src={media("studio/" + id + ".mp4")} aria-hidden="true"
        poster={media("studio/" + id + ".webp")} muted playsInline loop preload="none"
        onLoadedMetadata={event => { if (preview) event.currentTarget.currentTime = preview.time; }}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
    </button>
  );
}

function StudioViewer({ initial, close }: { initial: Selection; close: () => void }) {
  const [{ index, preview }, select] = useState(initial);
  const study = studies[index];
  const still = "studio/" + study.id + ".webp";

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.target instanceof HTMLVideoElement || event.altKey || event.ctrlKey || event.metaKey) return;
      const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (!step) return;
      event.preventDefault();
      select(current => ({ index: (current.index + step + studies.length) % studies.length }));
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, []);

  return (
    <Overlay label="Material Studies" close={close}>
      <figure className="studio-view">
        <figcaption aria-live="polite" aria-atomic="true">{study.title}</figcaption>
        {study.motion ? (
          <StudioClip key={study.id} id={study.id} label={study.motion} preview={preview} />
        ) : <Still src={still} alt={study.alt} eager />}
        <div className="studio-strip" role="group" aria-label="Select a study">
          {studies.map((item, i) => (
            <button key={item.id} aria-label={item.title} aria-pressed={index === i} onClick={() => select({ index: i })}>
              <Still src={"studio/" + item.id + ".webp"} alt="" eager />
              {item.motion && <Icon name="play" />}
            </button>
          ))}
        </div>
      </figure>
    </Overlay>
  );
}

export default function Studio() {
  const [selection, setSelection] = useState<Selection | null>(null);
  function open(event: MouseEvent<HTMLButtonElement>, selection: Selection) {
    event.currentTarget.focus({ preventScroll: true });
    setSelection(selection);
  }
  return (
    <section className="ms-dark ms-space cut-studio" id="materials" aria-labelledby="studio-heading">
      <FadeIn className="ms-medium">
        <h2 id="studio-heading">Material Studies</h2>
        <div className="studio-board">
          {featured.map((study, index) => <StudioTile key={study.id} index={index} open={open} />)}
        </div>
      </FadeIn>
      {selection && <StudioViewer initial={selection} close={() => setSelection(null)} />}
    </section>
  );
}
