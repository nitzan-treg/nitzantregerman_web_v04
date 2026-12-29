"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import FadeIn from "@/components/animation/FadeIn";
import { Icon, Loop, media, Overlay, Still } from "./Media";

const featured = [
  { id: "ion", title: "ION", detail: "Satin black", alt: "ION in profile with a black satin hull and silver engine bell", motion: "ION turning under the studio lights" },
  { id: "bell", title: "Engine bell", detail: "Brushed metal", alt: "Fine concentric lines inside the engine bell", motion: "A close pass over the brushed metal engine bell" },
  { id: "nose", title: "Docking plate", detail: "Gold fittings", alt: "Two gold fittings set into the silver docking plate", motion: "A wipe from the clay render to the finished docking plate" },
  { id: "shell", title: "Capsule", detail: "Brushed silver", alt: "The silver launch capsule in profile", motion: "The two halves of the capsule opening around ION" },
];
const studies: { id: string; title: string; alt: string; detail?: string; motion?: string }[] = [
  ...featured,
  { id: "rim", title: "Rear cap", detail: "Gunmetal rim", alt: "A ribbed dark rim beside the recessed Moonshot wordmark" },
  { id: "tip", title: "Nose cone", detail: "Satin black", alt: "The join between the black nose and brushed silver shell" },
  { id: "plasma", title: "Plasma study", alt: "A blue and violet glow wrapping around the nose of the capsule" },
  { id: "open", title: "Capsule separation", alt: "An exploded view of the two halves of the shell and the spacecraft inside" },
];

type Selection = { index: number; motion: boolean; preview?: { time: number; paused: boolean } };

function StudioTile({ index, open }: {
  index: number; open: (event: MouseEvent<HTMLButtonElement>, selection: Selection) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const study = featured[index];
  const profile = study.id === "ion" || study.id === "shell";
  function expand(event: MouseEvent<HTMLButtonElement>) {
    // Carry a paused detail or a playing camera move into the HD viewer.
    const clip = videoRef.current;
    open(event, { index, motion: true,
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

function StudioViewer({ initial, close }: { initial: Selection; close: () => void }) {
  const [{ index, motion, preview }, select] = useState(initial);
  const study = studies[index];
  const still = "studio/" + study.id + ".webp";

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.target instanceof HTMLVideoElement || event.altKey || event.ctrlKey || event.metaKey) return;
      const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (!step) return;
      event.preventDefault();
      select(current => ({
        index: (current.index + step + studies.length) % studies.length, motion: current.motion,
      }));
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, []);

  return (
    <Overlay label="Material Studies" close={close}>
      <figure className="studio-view">
        {motion && study.motion ? (
          <video key={study.id} src={media("studio/" + study.id + ".mp4")}
            poster={media(preview ? "studio/" + study.id + "-small.webp" : still)}
            onLoadedMetadata={event => { if (preview) event.currentTarget.currentTime = preview.time; }}
            aria-label={study.motion} autoPlay={!preview?.paused} muted playsInline loop controls />
        ) : <Still src={still} alt={study.alt} eager />}
        <figcaption>
          <span aria-live="polite" aria-atomic="true">
            {study.title}{study.detail && <span className="studio-detail">{study.detail}</span>}
          </span>
          {study.motion && (
            <div className="ms-choices" role="group" aria-label="Studio view">
              <button aria-pressed={!motion} onClick={() => select({ index, motion: false })}>Still</button>
              <button aria-pressed={motion} onClick={() => select({ index, motion: true })}>Motion</button>
            </div>
          )}
        </figcaption>
        <div className="studio-strip" role="group" aria-label="Select a study">
          {studies.map((item, i) => (
            <button key={item.id} aria-label={item.title} aria-pressed={index === i} onClick={() => select({ index: i, motion })}>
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
