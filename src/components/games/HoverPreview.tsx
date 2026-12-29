"use client";
import { useEffect, useRef } from "react";

/** Plays a game's short muted preview clip while its card is hovered or focused. Loads nothing until then. */
export function HoverPreview({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    const card = v?.closest("[data-game-card]");
    if (!v || !card || matchMedia("(prefers-reduced-motion: reduce)").matches || !matchMedia("(hover: hover)").matches) return;
    const play = () => { if (!v.src) v.src = src; v.style.opacity = "1"; v.play().catch(() => {}); };
    const stop = () => { v.pause(); v.style.opacity = "0"; };
    card.addEventListener("pointerenter", play); card.addEventListener("pointerleave", stop);
    card.addEventListener("focusin", play); card.addEventListener("focusout", stop);
    return () => {
      card.removeEventListener("pointerenter", play); card.removeEventListener("pointerleave", stop);
      card.removeEventListener("focusin", play); card.removeEventListener("focusout", stop);
    };
  }, [src]);
  return <video ref={ref} muted loop playsInline preload="none" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300" />;
}
