/* eslint-disable @next/next/no-img-element -- visuels statiques de démonstration */
"use client";

import { useState } from "react";

/** Carte exemple : la petite vignette échange sa place avec la grande image, un second clic remet tout comme avant. */
export function ShowcaseCard({ id, title, ask }: { id: string; title: string; ask: string }) {
  const [swapped, setSwapped] = useState(false);
  const big = swapped ? "before" : "after";
  const small = swapped ? "after" : "before";
  const label = (k: string) => (k === "before" ? "Avant" : "Après");

  return (
    <article className="group rounded-[24px] bg-white/[0.04] p-2.5 ring-1 ring-white/10 backdrop-blur transition-colors duration-300 hover:bg-white/[0.07]">
      <div className="relative overflow-hidden rounded-[16px]">
        <img
          key={big}
          src={`/gallery/${id}-${big}.jpg`}
          alt={`${title}, ${label(big).toLowerCase()}`}
          loading="lazy"
          className="block aspect-[4/5] w-full animate-fade-in object-cover"
        />
        <span className="absolute top-2.5 right-2.5 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur">
          {label(big)}
        </span>
        <button
          type="button"
          onClick={() => setSwapped((s) => !s)}
          aria-label={`Afficher la photo ${label(small).toLowerCase()}`}
          className="absolute bottom-2.5 left-2.5 w-[26%] overflow-hidden rounded-[8px] border border-white/70 shadow-lg transition-transform duration-200 hover:scale-105 active:scale-95"
        >
          <img src={`/gallery/${id}-${small}.jpg`} alt="" loading="lazy" className="block aspect-[4/5] w-full object-cover" />
          <span className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-center text-[9px] font-medium text-white">{label(small)}</span>
        </button>
      </div>
      <div className="px-2.5 pt-4 pb-2.5">
        <p className="text-[17px] font-semibold tracking-[-0.025em] text-ink">{title}</p>
        <p className="mt-1 text-[13px] leading-snug text-muted">«&nbsp;{ask}&nbsp;»</p>
      </div>
    </article>
  );
}
