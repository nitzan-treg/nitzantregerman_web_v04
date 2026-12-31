"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import Image from "next/image";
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

type Selection = { index: number; preview?: HTMLVideoElement; paused?: boolean };
type View = { current: Selection; incoming?: Selection };

function choose(view: View, index: number): View {
  if (index === view.incoming?.index) return view;
  if (index === view.current.index) return { current: view.current };
  return { current: view.current, incoming: { index } };
}

function StudioTile({ index, open }: {
  index: number; open: (event: MouseEvent<HTMLButtonElement>, selection: Selection) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const study = featured[index];
  const profile = study.id === "ion" || study.id === "shell";
  function expand(event: MouseEvent<HTMLButtonElement>) {
    // Carry a paused detail or a playing camera move into the HD viewer.
    const preview = videoRef.current ?? undefined;
    open(event, { index, preview, paused: preview?.paused });
  }
  return (
    <div className={profile ? "studio-profile" : "studio-macro"}>
      {!profile && <Loop name={"studio/" + study.id + "-small"} label={study.motion} videoRef={videoRef} />}
      <button className="studio-open" aria-haspopup="dialog"
        aria-label={"Enlarge " + study.title} onClick={expand}>
        {profile && <Still src={"studio/" + study.id + ".webp"} alt={study.alt} />}
        <span className="ms-plus"><Icon name="expand" /></span>
      </button>
    </div>
  );
}

type ViewerItem = {
  selection: Selection; incoming: boolean; reveal: (selection: Selection) => void;
};

function StudioPhoto({ selection, incoming, reveal }: ViewerItem) {
  const { id, alt } = studies[selection.index];
  const [fallback, setFallback] = useState(false);
  const src = fallback ? "thumbs/studio-" + id : "studio/" + id;
  return (
    <Image className="ms-still" src={media(src + ".webp")} alt={alt} inert={incoming}
      width={1600} height={900} unoptimized loading="eager"
      onLoad={() => reveal(selection)}
      onError={() => { if (fallback) reveal(selection); else setFallback(true); }} />
  );
}

function StudioClip({ selection, incoming, reveal }: ViewerItem) {
  const { id, motion } = studies[selection.index];
  const { preview } = selection;
  const ref = useRef<HTMLVideoElement>(null);
  const snapshot = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState<"loading" | "video" | "still">(() =>
    selection.paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "still" : "loading");

  // The two inline clips may be halfway through a move when enlarged.
  // Cover the HD seek with the exact frame paused by the dialog.
  useLayoutEffect(() => {
    const canvas = snapshot.current;
    if (!canvas || !preview || preview.readyState < 2) return;
    canvas.width = preview.videoWidth;
    canvas.height = preview.videoHeight;
    canvas.getContext("2d")?.drawImage(preview, 0, 0);
  }, [preview]);

  useEffect(() => {
    const clip = ref.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    let frame: number | undefined;
    function showStill() {
      if (disposed) return;
      setPhase("still");
      reveal(selection);
    }
    function present() {
      if (disposed || clip.paused || clip.seeking) {
        frame = undefined;
        return;
      }
      setPhase("video");
      reveal(selection);
    }
    function ready() {
      if (clip.seeking || clip.paused || clip.readyState < 2 || frame !== undefined) return;
      // Wait for a frame to reach the compositor, even on a cold decoder.
      if (clip.requestVideoFrameCallback) frame = clip.requestVideoFrameCallback(present);
      else present();
    }
    const stop = () => {
      if (reduced.matches) {
        clip.pause();
        showStill();
      }
    };
    clip.addEventListener("playing", ready);
    clip.addEventListener("seeked", ready);
    // A loading error is reported on the <source> inside the video.
    clip.addEventListener("error", showStill, true);
    reduced.addEventListener("change", stop);
    if (reduced.matches || selection.paused) showStill();
    else void clip.play().catch(showStill);
    return () => {
      disposed = true;
      if (frame !== undefined) clip.cancelVideoFrameCallback(frame);
      clip.removeEventListener("playing", ready);
      clip.removeEventListener("seeked", ready);
      clip.removeEventListener("error", showStill, true);
      reduced.removeEventListener("change", stop);
      clip.pause();
    };
  }, [selection, reveal]);

  function toggle() {
    const clip = ref.current!;
    if (clip.paused) void clip.play().catch(() => {});
    else clip.pause();
  }

  // The artwork in the thumbnail strip is a different render from frame zero.
  let poster: string | undefined;
  if (phase === "still") poster = media("studio/" + id + ".webp");
  else if (phase === "loading" && !incoming) {
    poster = media("studio/" + id + (preview ? "-small.webp" : "-start.webp"));
  }

  return (
    <button type="button" className="studio-media" onClick={toggle} inert={incoming}
      aria-label={(playing ? "Pause " : "Play ") + motion}>
      <video ref={ref} aria-hidden="true"
        poster={poster} muted playsInline loop preload="none"
        onLoadedMetadata={event => { if (preview) event.currentTarget.currentTime = preview.currentTime; }}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}>
        <source src={media("studio/" + id + ".mp4")} type="video/mp4" />
      </video>
      {preview && phase === "loading" && <canvas ref={snapshot} aria-hidden="true" />}
    </button>
  );
}

function StudioViewer({ initial, close }: { initial: Selection; close: () => void }) {
  const [{ current, incoming }, setView] = useState<View>({ current: initial });
  const study = studies[current.index];
  const selected = (incoming ?? current).index;
  // Keep the previous shot playing until its replacement can take over.
  // A late frame from a skipped thumbnail must never win a newer click.
  const reveal = useCallback((selection: Selection) => {
    setView(view => view.incoming === selection ? { current: selection } : view);
  }, []);

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.target instanceof HTMLVideoElement || event.altKey || event.ctrlKey || event.metaKey) return;
      const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (!step) return;
      event.preventDefault();
      setView(view => choose(view, ((view.incoming ?? view.current).index + step + studies.length) % studies.length));
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, []);

  return (
    <Overlay label="Material Studies" close={close}>
      <figure className="studio-view">
        <figcaption aria-live="polite" aria-atomic="true">{study.title}</figcaption>
        {[current, incoming].map(item => {
          if (!item) return null;
          const { id, motion } = studies[item.index];
          const Item = motion ? StudioClip : StudioPhoto;
          return <Item key={id} selection={item} incoming={item === incoming} reveal={reveal} />;
        })}
        <div className="studio-strip" role="group" aria-label="Select a study">
          {studies.map((item, i) => (
            <button key={item.id} aria-label={item.title} aria-pressed={selected === i} onClick={() => setView(view => choose(view, i))}>
              <Still src={"thumbs/studio-" + item.id + ".webp"} alt="" eager />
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
