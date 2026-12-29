"use client";

import Link from "next/link";
import { magnumCredits } from "@/data/nitzan-projects";
import ProjectHero from "@/components/ProjectHero";
import NitzanFooter from "@/app/NitzanFooter";
import { Chapter, Compare, Icon, Project, Watch } from "./Media";

const art = {
  wide: "746", tint: "#efe8db",
  motion: { fallbackVideo: "magnum-746", fps: 30, maxPixels: { small: 510000, wide: 2100000 } },
};

function End() {
  return <>
    <section className="mg-credits mg-column">
      <h2>Credits</h2>
      <dl>
        {magnumCredits.map(({ role, name, profile }) => <div key={role}>
          <dt>{role}</dt>
          <dd>{profile
            ? <a href={profile} target="_blank" rel="noopener noreferrer">{name}</a>
            : <bdi>{name}</bdi>}
          </dd>
        </div>)}
        <div><dt>Tools</dt><dd>Houdini, Blender</dd></div>
      </dl>
      <div className="mg-links">
        <Link href="/" scroll={false}><Icon name="back" /> All work</Link>
        <a href="#top">Back to top <Icon name="up" /></a>
        <Link href="/work/moonshot" scroll={false}>Moonshot <Icon name="next" /></Link>
      </div>
    </section>
    <NitzanFooter contentClassName="mg-column" />
  </>;
}

export function Film() {
  return <Project>
    <ProjectHero art={art} title="Magnum" />
    <section className="mg-column">
      <Watch />
      <div className="mg-cap mg-caption"><span>Magnum Tricolore</span><span>Screen Productions</span></div>
      <div className="mg-text mg-intro">
        <p>Screen Productions asked me to tear open a waffle cone for a six-second Magnum commercial. I built a procedural setup to control where the waffle split and how the pieces flew apart.</p>
      </div>
    </section>
    <section className="mg-block" id="blender">
      <div className="mg-column mg-text">
        <h2>Animating the pieces in Blender</h2>
        <p>In Geometry Nodes I could open the two sides together and still give each fragment its own rotation. The smallest crumbs kept moving after the cone opened.</p>
      </div>
      <Chapter tool="Blender" />
    </section>
    <section className="mg-block" id="houdini">
      <div className="mg-column mg-text">
        <h2>Building the fracture in Houdini</h2>
        <p>I wanted the waffle to split along one winding seam. I broke it into smaller pieces first, then grouped them by which side of the seam they fell on.</p>
      </div>
      <Chapter tool="Houdini" />
    </section>
    <section className="mg-wide mg-film-compare" id="torn-edge">
      <div className="mg-text">
        <h2>The torn edge</h2>
        <p>The diamond pattern repeats, but the break cuts across it. Drag across the image to compare the chipped edge in Blender with the finished shot.</p>
      </div>
      <Compare />
    </section>
    <End />
  </Project>;
}
