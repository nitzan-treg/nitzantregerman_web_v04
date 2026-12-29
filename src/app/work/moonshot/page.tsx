import type { Metadata } from "next";
import { moonshotThumbnail } from "@/data/nitzan-projects";
import Moonshot from "./Moonshot";
import "./moonshot.css";

const siteUrl = "https://www.nitzantregerman.com";
const url = siteUrl + "/work/moonshot";
const image = siteUrl + moonshotThumbnail;
const title = "Moonshot — Delivering Space";
const socialTitle = title + " — Nitzan Tregerman";
const description = "An animated film for Moonshot Space following ION from the MAGNETAR launcher to a satellite waiting for fuel in orbit.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: {
    type: "article",
    url,
    title: socialTitle,
    description,
    images: [{ url: image, width: 1920, height: 1080, alt: "ION above the coastline and the curve of Earth in Delivering Space" }],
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
        { "@type": "ListItem", position: 2, name: "Moonshot", item: url },
      ],
    },
  ],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Moonshot />
    </>
  );
}
