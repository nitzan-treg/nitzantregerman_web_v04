"use client";

import Image from "next/image";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

function media(file: string) {
  if (file === "magnum.mp4") return "/assets/videos/magnum-tricolore.mp4";
  if (file.endsWith(".mp4")) return "/assets/videos/magnum-" + file.replaceAll("/", "-");
  return "/assets/magnum/" + file;
}

// Each Film recording plays the two takes from one column back to back.
const filmRecordings = [
  { id: "blender-left", poster: "05", tool: "Blender", title: "Geometry Nodes and loose fragments",
    text: "I used the node tree to control how the fragments turn. In the close-up, you can see the chocolate on the back of each chip as it drifts away." },
  { id: "blender-right", poster: "06", tool: "Blender", title: "Opening and shading the cone",
    text: "I adjusted how far the two sides opened, then checked how the light caught the ridges of the waffle as the pieces turned." },
  { id: "houdini-left", poster: "02", tool: "Houdini", title: "Waffle pattern and fracture",
    text: "I wrapped a diamond grid around the cone, then pulled the pieces apart to check how the cracks cut through the raised ridges." },
  { id: "houdini-right", poster: "03", tool: "Houdini", title: "Shaping the tear",
    text: "I scattered small grids across the cone to cut the waffle into pieces. The red and purple groups show which side of the tear each piece follows." },
];

export function Icon({ name }: { name: "play" | "pause" | "next" | "back" | "up" | "expand" | "close" | "drag" }) {
  const paths = {
    next: "M2 12h20m-8-8 8 8-8 8", back: "M22 12H2m8-8-8 8 8 8",
    up: "M12 22V2m-8 8 8-8 8 8",
    expand: "M4 20 20 4M5 4h15v15", close: "M3 3l18 18M21 3 3 21",
    drag: "M9 7l-5 5 5 5m6-10 5 5-5 5",
  };
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none">
    {name === "play" || name === "pause" ?
      <path fill="currentColor" d={name === "play" ? "M6 3v18l15-9Z" : "M5 4h5v16H5zM14 4h5v16h-5z"} /> :
      <path stroke="currentColor" strokeWidth="1.5" d={paths[name]} />}
  </svg>;
}

function Still({ file, alt = "", eager = false }: { file: string; alt?: string; eager?: boolean }) {
  return <Image src={media(file + ".webp")} alt={alt} width={1920} height={1080}
    unoptimized className="mg-still" loading={eager ? "eager" : "lazy"} />;
}

const Player = createContext<(id: string) => void>(() => {});
const Obscured = createContext(false);
const useOpen = () => useContext(Player);

// Each visible loop plays independently. A manual pause survives scrolling and the player.
function useLoop() {
  const ref = useRef<HTMLVideoElement>(null);
  const obscured = useContext(Obscured);
  const [playing, setPlaying] = useState(false);
  const [intent, setIntent] = useState<boolean | null>(null);
  useEffect(() => {
    const el = ref.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const save = (navigator as Navigator & {connection?: {saveData?: boolean}}).connection?.saveData;
    let inside = false;
    function update() {
      const wantsMotion = intent ?? (!motion.matches && !save);
      if (inside && wantsMotion && !obscured && !document.hidden) {
        void el.play().catch(() => {});
      } else el.pause();
    }
    const observer = new IntersectionObserver(([e]) => {
      inside = e.isIntersecting;
      update();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", update);
    motion.addEventListener("change", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      motion.removeEventListener("change", update);
      el.pause();
    };
  }, [intent, obscured]);
  return { ref, playing, toggle: () => setIntent(!playing),
    onPlay: () => setPlaying(true), onPause: () => setPlaying(false) };
}

function StudyPreview({ study }: { study: (typeof filmRecordings)[number] }) {
  const { ref, playing, toggle, onPlay, onPause } = useLoop();
  const open = useOpen();
  const { id, title } = study;
  return <figure className="mg-clip">
    <video ref={ref} aria-label={title} muted playsInline loop preload="none"
      poster={media(study.poster + ".webp")} src={media("grid/" + id + ".mp4")}
      onPlay={onPlay} onPause={onPause} />
    <button className="mg-enlarge" onClick={() => open(id)} aria-haspopup="dialog" aria-label={"Expand " + title}>
      <Icon name="expand" />
    </button>
    <button className="mg-loop-toggle" onClick={toggle} data-playing={playing}
      aria-label={(playing ? "Pause " : "Play ") + title}>
      <Icon name={playing ? "pause" : "play"} />
    </button>
  </figure>;
}

export function Chapter({ tool }: { tool: "Houdini" | "Blender" }) {
  return <div className="mg-chapter" role="group" aria-label={tool + " recordings"}>
    {filmRecordings.filter(s => s.tool === tool).map(s => <StudyPreview key={s.id} study={s} />)}
  </div>;
}

function Screening({ id, select, close }: {
  id: string; select: (id: string) => void; close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const movie = useRef<HTMLVideoElement>(null);
  const recordings = filmRecordings;
  const i = recordings.findIndex(s => s.id === id);
  const clip = recordings[i];
  const count = recordings.length;
  const title = clip ? clip.tool + " / " + clip.title : "Magnum Tricolore";
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const el = ref.current!;
    const old = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = old;
    };
  }, []);

  useEffect(() => {
    const el = movie.current!;
    void el.play().catch(() => {}); // The native controls are always available.
    return () => { el.pause(); };
  }, [id]);

  return <dialog className="mg-viewer" aria-label="Video player" ref={ref} onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="mg-viewer-in">
      <div className="mg-player-row">
        <span aria-live="polite">{title}</span>
        <button aria-label="Close player" onClick={close}><Icon name="close" /></button>
      </div>
      <video key={id} ref={movie} poster={media((clip?.poster ?? "cone") + ".webp")}
        controls playsInline loop={!!clip} muted={!!clip} aria-label={title} src={media(id + ".mp4")} />
      <div className="mg-player-row">
        {clip ? <>
          <button aria-label="Previous recording" onClick={() => select(recordings[(i + count - 1) % count].id)}><Icon name="back" /></button>
          <span>{String(i + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}</span>
          <button aria-label="Next recording" onClick={() => select(recordings[(i + 1) % count].id)}><Icon name="next" /></button>
        </> : <>
          <button onClick={() => {
            const el = movie.current!;
            el.currentTime = 0;
            void el.play().catch(() => {});
          }}><Icon name="play" /> Replay</button>
          <button aria-pressed={slow} onClick={() => {
            const el = movie.current!;
            el.playbackRate = slow ? 1 : 0.25;
            setSlow(!slow);
            if (el.ended) { el.currentTime = 0; void el.play().catch(() => {}); }
          }}>{slow ? "Normal speed" : "Slow motion × 0.25"}</button>
        </>}
      </div>
      {clip && <p className="mg-study-note">{clip.text}</p>}
    </div>
  </dialog>;
}

export function Project({ children }: { children: ReactNode }) {
  const [id, select] = useState("");
  // The portfolio nav stays out of the way while looking at footage.
  useEffect(() => {
    const root = document.documentElement;
    let previous = window.scrollY;
    function show() { root.removeAttribute("data-magnum-reading"); }
    function scroll() {
      const y = window.scrollY;
      if (y < 100) show();
      if (Math.abs(previous - y) < 10) return;
      root.toggleAttribute("data-magnum-reading", y > 100 && y > previous);
      previous = y;
    }
    function hover(e: PointerEvent) { if (e.clientY < 28 && e.pointerType === "mouse") show(); }
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pointermove", hover, { passive: true });
    return () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pointermove", hover);
      show();
    };
  }, []);
  return <Player.Provider value={select}><Obscured.Provider value={!!id}>
    <article className="mg mg-film" id="top">{children}
      {id && <Screening id={id}
        select={select} close={() => select("")} />}
    </article>
  </Obscured.Provider></Player.Provider>;
}

export function Watch() {
  const open = useOpen();
  return <button className="mg-cover" aria-haspopup="dialog"
    aria-label="Watch the six-second Magnum commercial" onClick={() => open("magnum")}>
    <Still file="cone" eager />
    <span className="mg-watch-label"><span className="mg-circle"><Icon name="play" /></span>
      <span>Play film</span><span className="mg-duration">00:06</span>
    </span>
  </button>;
}

export function Compare() {
  const [cut, setCut] = useState(45);
  return <figure>
    <div className="mg-compare">
      <Still file="detail" alt="A close-up of the torn waffle and the chocolate ice cream underneath" />
      <div style={{clipPath: "inset(0 " + (100 - cut) + "% 0 0)"}}>
        <Still file="preview" alt="The same opening in the Blender viewport" />
      </div>
      <span className="mg-wipe" style={{left: cut + "%"}}><i><Icon name="drag" /></i></span>
      <input type="range" min="0" max="100" value={cut} aria-label="Compare the Blender model with the final shot"
        aria-valuetext={cut + "% Blender, " + (100 - cut) + "% final shot"} onChange={e => setCut(e.target.valueAsNumber)} />
    </div>
    <figcaption className="mg-cap">
      <button onClick={() => setCut(100)}>Blender viewport</button>
      <button onClick={() => setCut(0)}>Final shot</button>
    </figcaption>
  </figure>;
}
