"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import ThumbnailLoop from "@/components/ThumbnailLoop";
import { gsap, ScrollTrigger } from "@/lib/animations";
import {
  nitzanProfile,
  nitzanProjects,
  type NitzanProject,
} from "@/data/nitzan-projects";
import NitzanFooter from "./NitzanFooter";

/* ------------------------------------------------------------------ */
/*  Project Card — matches Qavim ProjectCard exactly                   */
/* ------------------------------------------------------------------ */

function NitzanProjectCard({ project }: { project: NitzanProject }) {
  return (
    <Link
      href={`/work/${project.slug}`}
      scroll={false}
      className="group block"
    >
      <figure className="relative aspect-[16/9] overflow-hidden">
        {project.fullFramePreview ? (
          <ThumbnailLoop src={project.fullFramePreview} poster={project.thumbnail} />
        ) : project.thumbnailVideo ? (
          <video
            poster={project.thumbnail}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            className="absolute inset-0 h-full w-full object-cover scale-[1.15] transition-transform duration-500 ease-out group-hover:scale-[1.18]"
          >
            <source src={project.thumbnailVideo} type="video/mp4" />
          </video>
        ) : (
          <Image
            src={project.thumbnail}
            alt={`${project.title} — ${project.subtitle}`}
            fill
            sizes="(max-width: 768px) 80vw, 40vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        )}
      </figure>

      <hgroup className="mt-4">
        <h2 className="text-brand-text text-lg font-medium tracking-tight md:text-xl">
          {project.title}
        </h2>
        <h3 className="text-brand-muted text-lg font-light tracking-tight">
          {project.subtitle}
        </h3>
      </hgroup>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/*  Project Grid — matches Qavim offset two-column layout              */
/* ------------------------------------------------------------------ */

function NitzanProjectGrid({ projects }: { projects: NitzanProject[] }) {
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    const items = grid.querySelectorAll<HTMLElement>("[data-grid-item]");
    if (items.length === 0) return;

    gsap.set(items, { opacity: 0, y: 24 });

    items.forEach((item, i) => {
      gsap.to(item, {
        opacity: 1,
        y: 0,
        duration: 0.6,
        ease: "power3.out",
        delay: (i % 6) * 0.05,
        scrollTrigger: {
          trigger: item,
          start: "top 90%",
          once: true,
        },
      });
    });

    return () => {
      ScrollTrigger.getAll().forEach((t) => {
        const trigger = t.trigger;
        if (trigger && grid.contains(trigger)) t.kill();
      });
    };
  }, [projects]);

  // Keep the same reading order on phones and keyboards. Stagger only the right column.
  return (
    <div
      ref={gridRef}
      className="grid grid-cols-1 gap-y-10 md:grid-cols-2 md:gap-x-10 md:gap-y-14 lg:gap-x-12"
    >
      {projects.map((project) => (
        <div
          key={project.slug}
          data-grid-item
          className="md:even:relative md:even:top-[12vw] md:even:last:mb-[12vw]"
        >
          <NitzanProjectCard project={project} />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

/* The picture appears only if the video can't play: an iPhone in Low Power Mode
   refuses, and some networks block the host. Everyone else sees the video start
   as usual. */
function OpeningVideo({ src, still, loop, isText, className }: {
  src: string; still: string; loop?: boolean; isText?: boolean; className: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current!;
    const showStill = () => { video.poster = still; };
    // A failed download is reported on the <source>, sometimes before this runs.
    video.addEventListener("error", showStill, true);
    const check = setTimeout(() => {
      if (video.networkState === video.NETWORK_NO_SOURCE) showStill();
    }, 1000);
    if (video.paused && !video.ended) {
      video.play().catch((error) => {
        if (error.name === "AbortError") return;
        showStill();
        // iOS draws a play button on every autoplay video it holds back. On the
        // intro it would cover the words. Safari only rechecks when "controls"
        // changes, so switch it on and off. NitzanShell still starts it on a tap.
        if (isText) {
          video.autoplay = false;
          video.controls = true;
          video.controls = false;
          video.dataset.startOnTap = "";
        }
      });
    }
    return () => {
      video.removeEventListener("error", showStill, true);
      clearTimeout(check);
    };
  }, [still, isText]);
  return (
    <video ref={ref} autoPlay muted loop={loop} playsInline className={className}>
      <source src={src} type="video/mp4" />
    </video>
  );
}

export default function HomeClient() {
  return (
    <>
      {/* ── HERO VIDEO (showreel teaser) ──────────────────── */}
      <section className="relative h-[57.5vh] overflow-hidden bg-black">
        <OpeningVideo
          src={nitzanProfile.showreelTease}
          still="/assets/images/showreel-poster.jpg"
          loop
          className="absolute inset-0 h-full w-full object-cover"
        />
      </section>

      {/* ── TAGLINE VIDEO (animated text render) ──────────── */}
      <section className="flex min-h-[calc(100vh-57.5vh)] items-center bg-white px-6 md:px-10 lg:px-16">
        <div className="max-w-[1243px]">
          <OpeningVideo
            src={nitzanProfile.heroVideo}
            still="/assets/images/hero-intro.webp"
            isText
            className="w-full h-auto"
          />
        </div>
      </section>

      {/* ── PROJECTS ─────────────────────────────────────── */}
      <section
        id="work"
        className="pt-6 pb-6 md:pt-8 md:pb-8 lg:pt-10 lg:pb-10"
      >
        <div className="w-full px-12 md:px-20 lg:px-32">
          <NitzanProjectGrid projects={nitzanProjects} />
        </div>
      </section>

      <NitzanFooter contentClassName="w-full px-12 md:px-20 lg:px-32" />
    </>
  );
}
