/* eslint-disable @next/next/no-img-element -- photo générée (blob:), next/image n'apporte rien ici */
"use client";

import { useEffect } from "react";
import { Button } from "./ui/Button";

/**
 * Enregistrement d'une photo sur téléphone quand la feuille de partage n'est pas disponible
 * (navigateur intégré de TikTok ou d'Instagram, par exemple) : la photo s'affiche, un appui long l'enregistre.
 */
export function SaveSheet({ url, onClose }: { url: string; onClose: () => void }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-canvas/95" role="dialog" aria-modal="true" aria-label="Enregistrer la photo">
      <div className="flex items-center justify-between px-5 pt-4 pb-3">
        <p className="text-[15px] font-semibold tracking-[-0.02em] text-ink">Ta photo</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-ink"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
            <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center px-5">
        <img src={url} alt="Ta photo retouchée" className="max-h-full max-w-full rounded-[18px] object-contain shadow-[0_0_0_1px_rgba(255,255,255,0.12)]" />
      </div>

      <div className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center">
        <p className="text-[14px] leading-snug text-ink">
          <span className="font-semibold">Appuie longuement sur la photo</span>, puis choisis « Enregistrer l&apos;image » ou « Ajouter à Photos ».
        </p>
        <Button variant="secondary" size="lg" onClick={onClose} className="mt-4 w-full">
          Terminé
        </Button>
      </div>
    </div>
  );
}
