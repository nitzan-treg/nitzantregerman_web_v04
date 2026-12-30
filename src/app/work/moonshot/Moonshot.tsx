"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ProjectHero from "@/components/ProjectHero";
import FadeIn from "@/components/animation/FadeIn";
import NitzanFooter from "@/app/NitzanFooter";
import { nitzanProfile } from "@/data/nitzan-projects";
import { FilmButton, Icon, Loop, Still } from "./Media";
import Compare from "./Compare";
import Skies from "./Skies";
import Studio from "./Studio";

const art = { wide: "41", tint: "#abc6f2" };

function useReadingNav() {
  // Let the art and captions use the full viewport while reading. The shared
  // navigation returns on upward scroll, keyboard focus or a pointer at the top.
  useEffect(() => {
    const root = document.documentElement;
    let previous = window.scrollY;
    function show() { root.removeAttribute("data-ms-reading"); }
    function scroll() {
      const y = Math.max(0, window.scrollY);
      if (y < 112) show();
      if (Math.abs(y - previous) < 14) return;
      root.toggleAttribute("data-ms-reading", y > 112 && y > previous);
      previous = y;
    }
    function mouse(event: PointerEvent) {
      if (event.pointerType === "mouse" && event.clientY < 26) show();
    }
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pointermove", mouse, { passive: true });
    return () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pointermove", mouse);
      show();
    };
  }, []);
}

function End() {
  const credits = [
    ["Client", "Moonshot Space"],
    ["Producer", "Nitzan Tregerman"],
    ["3D & animation", "Nitzan Tregerman, Yonatan Bary"],
    ["Sound", "Roy Zilbersher"],
    ["Tools", "Blender, Houdini, Seedance, After Effects, Premiere Pro"],
  ];
  return (
    <>
      <section className="ms-column ms-end">
        <FadeIn>
          <h2>The Team</h2>
          <dl>
            {credits.map(([role, name]) => (
              <div key={role}><dt>{role}</dt><dd>{name}</dd></div>
            ))}
          </dl>
        </FadeIn>
        <FadeIn className="ms-contact">
          <h2>Working on a space project?</h2>
          <a href={"mailto:" + nitzanProfile.email + "?subject=Space%20film%20inquiry"}>
            Tell me about it <Icon name="arrow" />
          </a>
        </FadeIn>
        <div className="ms-end-links">
          <Link href="/" scroll={false}><Icon name="prev" /> All work</Link>
        </div>
      </section>
      <NitzanFooter contentClassName="ms-column" />
    </>
  );
}

function FilmOpening() {
  return (
    <>
      <ProjectHero art={art} title="Moonshot" />
      <div className="ms-column">
        <FadeIn><FilmButton /></FadeIn>
        <FadeIn className="ms-intro">
          <h2>A delivery in orbit</h2>
          <p>Moonshot Space wanted to show how their electromagnetic launcher, MAGNETAR, could send a small spacecraft called ION to refuel a satellite in orbit.</p>
          <p>I brought Yonatan Bary and Roy Zilbersher together to make <em>Delivering Space</em>. I produced the film from the first treatment to the final mix. Over five months we drew the storyboards, planned every shot in 3D, animated and rendered the flight, then cut the film and built its sound.</p>
        </FadeIn>
      </div>

      <FadeIn className="ms-wide"><Loop name="opening" label="The opening descent from the Moon to MAGNETAR" /></FadeIn>
    </>
  );
}

const experiments = [
  ["deck/research", "Magnetism", "Sketches and Houdini tests for the magnetic field"],
  ["deck/field", "Cutaway", "Field lines inside the launcher, from simulation to render"],
  ["deck/plasma", "Plasma", "A grid of violet plasma tests"],
  ["launch", "Ascent", "The completed launch over Earth"],
];

function FieldStudies() {
  const [selected, select] = useState(0);
  const [clip, , alt] = experiments[selected];
  return (
    <div className="cut-field">
      <h2>Field studies</h2>
      <Loop key={clip} name={clip} label={alt} />
      <div className="cut-stills" role="group" aria-label="Field experiments">
        {experiments.map(([name, title], i) => (
          <button key={name} onClick={() => select(i)} aria-pressed={i === selected}>
            <Still src={"thumbs/" + name.replace("/", "-") + ".webp"} alt="" />
            <span>{title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Moonshot() {
  useReadingNav();
  return (
    <article className="ms ms-cut">
      <FilmOpening />
      <Studio />

      <section className="ms-space">
        <FadeIn className="ms-column ms-copy">
          <h2>Inside MAGNETAR</h2>
          <p>We simulated the magnetic field in Houdini to control exactly how it moved from coil to coil. We assembled the sequence in Blender and composited it into one continuous 30-second shot.</p>
        </FadeIn>
        <FadeIn className="ms-wide edition-trio">
          <Loop name="shots/coils" label="Magnetic field around the capsule as the coils fire" />
          <Loop name="shots/tunnel" label="View down the launch tube" />
          <Loop name="shots/plume" label="The edge of the violet wake" />
        </FadeIn>
      </section>

      <section className="ms-dark ms-space">
        <FadeIn className="ms-medium"><FieldStudies /></FadeIn>
      </section>

      <section className="ms-space">
        <FadeIn className="ms-column ms-copy">
          <h2>From Blender to Seedance</h2>
          <p>We developed our in-house tools to combine the precision of 3D animation in Blender with the shading, lighting and surface detail of Seedance 2.5.</p>
        </FadeIn>
        <div className="ms-medium">
          <Compare />
        </div>
      </section>

      <section className="ms-dark cut-scenes">
        <div className="ms-medium">
          <FadeIn className="ms-copy">
            <h2>Look Development</h2>
            <p>Exploring different lighting conditions and environments for the launch sequence.</p>
          </FadeIn>
          <Skies />
        </div>
      </section>
      <div className="ms-closing">
        <Still src="deck/dawn.webp" alt="Four views of the sunrise in orbit, joined along the curve of Earth" />
      </div>
      <End />
    </article>
  );
}
