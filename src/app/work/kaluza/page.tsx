import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import NitzanFooter from "@/app/NitzanFooter";
import ProjectHero from "@/components/ProjectHero";
import { nitzanProjects } from "@/data/nitzan-projects";
import { Film, Loop, Studio } from "./Media";
import styles from "./studio.module.css";

const project = nitzanProjects.find(({ slug }) => slug === "kaluza")!;
const next = nitzanProjects.find(({ slug }) => slug === "magnum")!;
const { title } = project;
const siteUrl = "https://www.nitzantregerman.com";
const url = siteUrl + "/work/kaluza";
const description = "A 25-second rebrand film for Kaluza with Mummu. Follow a glass disc from early Houdini tests through flock simulations, glass shading and the final Karma renders.";
const cover = siteUrl + project.thumbnail;

export const metadata: Metadata = {
  title,
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: url },
  openGraph: {
    type: "article",
    url,
    title: `${title} — Nitzan Tregerman`,
    description,
    images: [{ url: cover, width: 1920, height: 1080, alt: "A glass ribbon catching blue and amber reflections against sage green" }],
  },
  twitter: { card: "summary_large_image", title, description, images: [cover] },
};

const whiteLines = { wide: "63", tint: "#bdccb8" };
const details = [...project.credits, { role: "Tools", name: project.tools.join(", ") }];
const person = { "@id": siteUrl + "/#person" };
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CreativeWork",
      "@id": url + "#creativework",
      name: title,
      description,
      url,
      image: cover,
      creator: person,
      author: person,
      inLanguage: "en",
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: title, item: url },
      ],
    },
  ],
};

export default function KaluzaPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Studio>
        <ProjectHero art={whiteLines} title={title} />

        <div className={styles.opening} id="film">
          <Film />
          <p className={styles.intro}>{project.description[0]}</p>
        </div>

        <section className={styles.band} id="flowing">
          <div className={styles.wide}>
            <div className={styles.copy}>
              <h2>From particles to a ribbon</h2>
              <p>
                I used Houdini’s VEX language to position and orient each puck on
                the ribbon. We could tweak the parameters and see the pucks follow
                in real time.
              </p>
            </div>
            <Film study="ribbon" />
            <div className={styles.copy}>
              <h3>Weaving four strands</h3>
              <p>
                As the pucks settled into four strands, I merged them into a signed
                distance field (SDF), smoothed it and converted it back to a mesh.
              </p>
            </div>
            <div className={styles.pair}>
              <figure>
                <Loop name="viewport" poster="viewport" label="the discs merging into ribbons" />
              </figure>
              <Film study="weave" />
            </div>
          </div>
        </section>

        <section className={`${styles.wide} ${styles.feature}`} id="lighting">
          <div className={styles.featureText}>
            <h2>Light through glass</h2>
            <p>
              We split the palette across four lights. To get more blue along one
              edge, we could move that light without touching the shader.
            </p>
          </div>
          <figure>
            <Loop name="header" poster="pleat" label="the light moving across the glass ribbons" />
          </figure>
        </section>

        <section className={styles.wide} id="research" aria-labelledby="behind-the-scenes">
          <div className={styles.copy}>
            <h2 id="behind-the-scenes">Research &amp; development</h2>
            <p>
              We tested different bends and twists to show how the shape of the
              glass evolves as energy moves through it.
            </p>
          </div>
          <div className={styles.researchFilms} id="chronology">
            <Film name="research" />
            <div className={styles.pair} id="experiments">
              <Film study="waves" />
              <Film study="refraction" />
            </div>
            <figure>
              <Loop name="unfold" poster="unfold" label="the surface unfolding" />
            </figure>
          </div>
        </section>

        <section className={styles.wide} id="harmony">
          <div className={styles.copy}>
            <h2>The golden ratio</h2>
            <p>
              The golden ratio had to be a big part of the film, so I wrote a VEX
              function to build the shell. Every quarter turn, it multiplied the
              spiral’s radius by 1.618.
            </p>
          </div>
          <div className={styles.pair}>
            <Film study="harmony" />
            <figure>
              <Loop name="harmony" poster="vortex" label="the curves spiralling outwards in the last shot" />
            </figure>
          </div>
        </section>

        <section className={styles.wide} id="folding">
          <div className={styles.copy}>
            <h2 id="process-films">Folding glass</h2>
            <p>
              Most of the work here comes from two Houdini nodes, Bend and Twist.
              I animated the bend from 180° to 1° and the twist from 470° to zero.
            </p>
          </div>
          <div className={styles.pair}>
            <Film study="fold" />
            <figure>
              <Loop name="emerging" poster="seed" label="the glass shell unfolding" />
            </figure>
          </div>
        </section>

        <section className={styles.wide} id="multiplication">
          <div className={styles.copy}>
            <h2>From four discs to 70,049 points</h2>
            <p>
              I built a system that duplicated the particles every other frame.
              We could control how fast the simulation grew by adjusting how many
              copies we kept.
            </p>
          </div>
          <div className={styles.pair}>
            <Film study="multiplication" />
            <Film study="currents" />
          </div>
        </section>

        <section className={`${styles.wide} ${styles.feature} ${styles.flock}`} id="flock">
          <div className={styles.featureText}>
            <h2>Directing a flock</h2>
            <p>
              These are a few tests I did in Houdini to get the particles moving
              as a flock. I wanted the group to turn together while individual
              pucks could still overtake each other.
            </p>
          </div>
          <Film study="flock" />
        </section>

        <div className={styles.wide}>
          <section className={styles.details} id="details">
            <h2>Project details</h2>
            <dl>
              {details.map(({ role, name }) => (
                <div key={role}><dt>{role}</dt><dd className={role === "Work" ? styles.scope : undefined}>{name}</dd></div>
              ))}
            </dl>
          </section>

          <Link href={`/work/${next.slug}`} scroll={false} className={styles.next}>
            <div>
              <span>Next project</span>
              <h2>{next.title} <span aria-hidden="true">↗</span></h2>
            </div>
            <Image src={next.thumbnail} alt="" width={640} height={360} unoptimized />
          </Link>
          <div className={styles.end}>
            <Link href="/" scroll={false}>← All work</Link>
            <a href="#top">Back to top ↑</a>
          </div>
        </div>
      </Studio>
      <NitzanFooter contentClassName={styles.wide} />
    </>
  );
}
