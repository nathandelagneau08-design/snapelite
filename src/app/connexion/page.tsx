import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Wordmark } from "@/components/Header";
import { SignIn } from "@/components/SignIn";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Connexion — ${BRAND}` };

const PERKS = ["Résultat en 40 secondes environ", "Format et résolution d'origine", "Tes photos restent privées et supprimables à tout moment"];

export default function ConnexionPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/">
            <Wordmark />
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-16">
          <p className="animate-rise text-eyebrow text-muted">Connexion</p>
          <h1 className="mt-4 animate-rise text-[40px] font-medium leading-[1.02] tracking-[-0.04em] text-ink [animation-delay:60ms] sm:text-[46px]">
            Ouvre ton studio.
          </h1>
          <p className="mt-4 animate-rise text-[15px] leading-relaxed text-muted [animation-delay:120ms]">
            Connecte-toi, ou crée ton compte en quelques secondes avec ton adresse e-mail.
          </p>

          <div className="mt-9 animate-rise [animation-delay:180ms]">
            <SignIn />
          </div>

          <ul className="mt-10 animate-rise space-y-3 border-t border-line pt-8 [animation-delay:240ms]">
            {PERKS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-[13px] text-muted">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden className="shrink-0 text-ink">
                  <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {p}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-[12px] text-faint">
          {BRAND} n&apos;utilise ton adresse e-mail que pour ton compte et tes factures. Ton mot de passe est chiffré : personne ne peut le lire.
        </p>
      </div>

      <div className="relative hidden p-3 lg:block">
        <div className="relative h-full overflow-hidden rounded-[22px] bg-canvas-2">
          <Image
            src="/gallery/c-parking-after.jpg"
            alt="Exemple : une Ferrari 296 GTB à la place d'une citadine"
            fill
            priority
            sizes="55vw"
            className="animate-fade-in object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/55 to-transparent px-8 pt-24 pb-8 text-white">
            <p className="text-[13px] text-white/70">Demande</p>
            <p className="mt-1.5 max-w-md text-[20px] font-medium leading-snug tracking-[-0.02em]">
              «&nbsp;Remplace la Clio blanche par une Ferrari 296 GTB rouge&nbsp;»
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
