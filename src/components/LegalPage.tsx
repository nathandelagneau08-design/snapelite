import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "./Header";

/** Mise en page commune des pages légales. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex h-14 w-full max-w-[760px] items-center justify-between px-5 sm:px-8">
        <Link href="/">
          <Wordmark />
        </Link>
        <Link href="/" className="text-[13px] text-muted transition-colors hover:text-ink">
          Retour
        </Link>
      </header>
      <main className="mx-auto w-full max-w-[760px] flex-1 px-5 pt-14 pb-24 sm:px-8">
        <h1 className="text-[clamp(2rem,4vw,2.75rem)] leading-none font-medium tracking-[-0.035em] text-ink">{title}</h1>
        <p className="mt-4 text-[13px] text-faint">Dernière mise à jour : {updated}</p>
        <div className="mt-12 space-y-10 text-[15px] leading-relaxed text-muted [&_a]:text-ink [&_a]:underline [&_a]:decoration-line-strong [&_a]:underline-offset-4 [&_h2]:mb-3 [&_h2]:text-[19px] [&_h2]:font-medium [&_h2]:tracking-[-0.02em] [&_h2]:text-ink [&_li]:mt-1.5 [&_p+p]:mt-3 [&_strong]:font-medium [&_strong]:text-ink [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </div>
      </main>
      <footer className="mx-auto w-full max-w-[760px] px-5 pb-10 text-[12px] text-faint sm:px-8">
        <nav aria-label="Pages légales" className="flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-6">
          <Link href="/mentions-legales" className="hover:text-ink">Mentions légales</Link>
          <Link href="/cgv" className="hover:text-ink">Conditions de vente</Link>
          <Link href="/confidentialite" className="hover:text-ink">Confidentialité</Link>
        </nav>
      </footer>
    </div>
  );
}
