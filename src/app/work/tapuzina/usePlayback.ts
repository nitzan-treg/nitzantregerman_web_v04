import { useEffect, type RefObject } from "react";

/* Plays a video while it is on screen, unless the visitor pressed pause (`intent` is false) or prefers
   less motion. Pressing play (`intent` is true) wins over that preference.

   It is started from here and not with the autoplay attribute. The page transition copies this markup,
   and a copied video would play on its own, aloud if it has sound. */
export default function usePlayback(ref: RefObject<HTMLVideoElement | null>, intent: boolean | null) {
  useEffect(() => {
    const video = ref.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    function update() {
      if ((intent ?? !still.matches) && visible && !document.hidden) void video.play().catch(() => {});
      else video.pause();
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }, { threshold: 0.2 });
    // Some WebKit decoders pause as the loop jumps back to zero. A pause anywhere else is meant.
    const looped = () => { if (video.seeking && video.currentTime < 0.1) update(); };
    observer.observe(video);
    video.addEventListener("pause", looped);
    still.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      video.removeEventListener("pause", looped);
      still.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [ref, intent]);
}
