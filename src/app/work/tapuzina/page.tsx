import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import NitzanFooter from "@/app/NitzanFooter";
import ProjectHero from "@/components/ProjectHero";
import FadeIn from "@/components/animation/FadeIn";
import { nitzanProjects } from "@/data/nitzan-projects";
import Film from "./Film";
import Turn from "./Turn";

const project = nitzanProjects.find(({ slug }) => slug === "tapuzina")!;
const next = nitzanProjects[0];
const credits = [...project.credits, { role: "Tools", name: project.tools.join(", ") }];

const siteUrl = "https://www.nitzantregerman.com";
const url = siteUrl + "/work/tapuzina";
const image = siteUrl + project.thumbnail;
const { title } = project;
const socialTitle = title + " — Nitzan Tregerman";
const description = "A six-second 3D ad for Tapuzina, the Israeli orange drink. The bottle spins and comes round as a can.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: {
    type: "article",
    url,
    title: socialTitle,
    description,
    images: [{ url: image, width: 1920, height: 1080, alt: "Grape, orange and lemon-mint Tapuzina cans" }],
  },
  twitter: { card: "summary_large_image", title: socialTitle, description, images: [image] },
};

const person = { "@id": siteUrl + "/#person" };
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CreativeWork",
      "@id": url + "#creativework",
      name: title,
      headline: title,
      description,
      url,
      image,
      creator: person,
      author: person,
      keywords: project.tools.join(", "),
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

const hero = { wide: "107", tint: "#fae0af" }; // Morph

// The same gutters and type as the other project pages.
const gutters = "px-6 sm:px-10 md:px-[8%] lg:px-[12%] xl:px-[20%]";
const heading = { fontSize: "clamp(1.4rem, 2.4vw, 1.8rem)" };
const body = { fontSize: "clamp(0.95rem, 1.8vw, 1.4rem)" };
const column = { fontSize: "clamp(0.95rem, 1.5vw, 1.4rem)" };   // for text set beside a picture

export default function TapuzinaPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ProjectHero art={hero} title={title} />

      <section className={`${gutters} pb-16 md:pb-24`}>
        <Film>
          <FadeIn className="mt-8 space-y-5 md:mt-10">
            <p className="text-brand-text font-light text-pretty leading-[1.55] md:leading-[1.6]" style={column}>
              A six-second ad announcing that Tapuzina, the Israeli orange drink, now comes in
              a can. I did all the 3D animation at Screen Productions, in 9:16 and 16:9.
            </p>
            <p className="text-brand-text font-light text-pretty leading-[1.55] md:leading-[1.6]" style={column}>
              It opens with a play on the line Israelis remember from election night 1977,
              “Ladies and gentlemen, a turnaround!” On that last word, the bottle becomes a can.
            </p>
          </FadeIn>
        </Film>
      </section>

      <section className={gutters}>
        <Turn>
          <h2>Built from the ground&nbsp;up in Blender&nbsp;3D.</h2>
          <p>
            I took the real bottle and can, modeled both, then shaded and animated them. This is
            how they look in plain clay, before the color.
          </p>
        </Turn>
      </section>

      <section className={`${gutters} py-14 md:py-20`}>
        <FadeIn>
          <h2 className="text-brand-text mb-8 font-medium md:mb-10" style={heading}>Credits</h2>
        </FadeIn>
        <dl className="border-brand-border border-b">
          {credits.map(({ role, name }, i) => (
            <FadeIn
              key={role} delay={(i + 1) * 0.06}
              className="border-brand-border grid grid-cols-[9rem_1fr] items-baseline gap-x-6 border-t py-4 md:grid-cols-[14rem_1fr] md:py-5"
            >
              <dt className="text-brand-muted font-medium tracking-[0.18em] uppercase" style={{ fontSize: "clamp(0.8rem, 1vw, 0.95rem)" }}>
                {role}
              </dt>
              <dd className="text-brand-text font-light leading-[1.5]" style={body}>{name}</dd>
            </FadeIn>
          ))}
        </dl>
      </section>

      <section className={`${gutters} pt-8 pb-16 md:pb-24`}>
        <Link href={`/work/${next.slug}`} scroll={false} className="group block">
          <FadeIn>
            <p className="text-brand-muted mb-2 text-[1.05rem] font-medium tracking-widest uppercase">Next Project</p>
            <h2
              className="text-brand-text mb-6 font-light tracking-tight transition-opacity group-hover:opacity-70"
              style={{ fontSize: "clamp(1.5rem, 4vw, 3rem)" }}
            >
              {next.title}
            </h2>
          </FadeIn>
          <FadeIn delay={0.1}>
            <div className="relative aspect-[16/9] w-full overflow-hidden">
              <Image
                src={next.thumbnail} alt={next.title} fill sizes="(min-width: 1200px) 1200px, 100vw"
                className="object-cover transition-transform duration-700 group-hover:scale-[1.02]"
              />
            </div>
          </FadeIn>
        </Link>
      </section>

      <NitzanFooter contentClassName={`w-full ${gutters}`} />
    </>
  );
}
