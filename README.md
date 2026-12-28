# nitzantregerman.com

Portfolio site — 3D animation & VFX work by Nitzan Tregerman. Built with Next.js 16, React 19, Tailwind v4, GSAP, and framer-motion.

## Structure

- `src/app/` — routes: `/` (home grid), `/about`, `/work/[slug]`, plus auto-generated `/sitemap.xml` and `/_not-found`.
- `src/components/ProjectHero.tsx` — per-project V3 motion and responsive fallback selection.
- `public/assets/motion/v3-1/` — shared WebGL 2 runtime, ten active studies with responsive stills, and the previous Handshake and Undertow assets.
- `src/components/animation/` — GSAP-driven scroll primitives (`FadeIn`, `TextReveal`).
- `src/data/nitzan-projects.ts` — every project's metadata, copy, and asset paths.
- `public/assets/images/` — posters, portraits, icons, favicons.
- Root: `next.config.ts`, `tsconfig.json`, `package.json`, `eslint.config.mjs`, `postcss.config.mjs`.

## Project backgrounds

The page renders its title and a local WebP background before the animation loads. Each route loads one study. Tel Aviv Houdini Group uses Afterlight on both desktop and mobile. The header uses the original 2.68:1 framing at standard desktop sizes, with the title at 43% of the field. The white tail meets the media below.

The runtime limits pixel count and frame rate, lowers detail under sustained load and stops drawing offscreen. A static frame remains available with reduced motion, Data Saver, blocked scripts, insufficient performance or unavailable WebGL 2. Pointer gestures leave vertical touch scrolling and pinch zoom available.

Assets under `/assets/` have a one-year immutable cache. For a new release, change the version directory and the path in `ProjectHero.tsx` together. The mobile breakpoint must agree in the component and its CSS module.
