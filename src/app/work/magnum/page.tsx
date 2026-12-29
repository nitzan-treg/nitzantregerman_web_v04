import type { Metadata } from "next";
import { magnumThumbnail } from "@/data/nitzan-projects";
import { Film } from "./Magnum";
import "./magnum.css";

const siteUrl = "https://www.nitzantregerman.com";
const url = siteUrl + "/work/magnum";
const image = siteUrl + magnumThumbnail;
const title = "Magnum Tricolore";
const socialTitle = title + " — Nitzan Tregerman";
const description = "How Nitzan Tregerman fractured a waffle cone in Houdini and animated the pieces in Blender for a six-second Magnum commercial with Screen Productions.";

export const metadata: Metadata = {
  title,
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: url },
  openGraph: {
    type: "article",
    url,
    title: socialTitle,
    description,
    images: [{ url: image, width: 1920, height: 1080, alt: "The Magnum waffle cone tearing open to reveal chocolate ice cream" }],
  },
  twitter: {
    card: "summary_large_image",
    title: socialTitle,
    description,
    images: [image],
  },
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
      inLanguage: "en",
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Magnum", item: url },
      ],
    },
  ],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Film />
    </>
  );
}
