"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { BRAND, NAV_LINKS } from "@/lib/brand";
import { ButtonLink } from "./ui/Button";

/** En-tête fixe : bordure et flou n'apparaissent qu'une fois la page défilée. */
function Bar({ center, right }: { center?: ReactNode; right: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    const raf = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-[background-color,border-color] duration-300 ${
        scrolled ? "border-line bg-canvas/85 backdrop-blur-xl backdrop-saturate-150" : "border-transparent bg-canvas"
      }`}
    >
      <div className="mx-auto grid h-14 max-w-[1200px] grid-cols-[1fr_auto] items-center px-5 sm:px-8 md:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="justify-self-start">
          <Wordmark />
        </Link>
        <div className="hidden md:block">{center}</div>
        <div className="flex items-center gap-2 justify-self-end">{right}</div>
      </div>
    </header>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={`text-[24px] font-semibold leading-none tracking-[-0.04em] text-ink ${className}`}>{BRAND}</span>;
}

/** En-tête de la page d'accueil. */
export function SiteHeader() {
  return (
    <Bar
      center={
        <nav aria-label="Navigation principale" className="flex items-center gap-9">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="text-[13px] text-muted transition-colors duration-200 hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
      }
      right={
        <>
          <ButtonLink href="/connexion" variant="ghost" size="sm" className="max-[400px]:hidden">
            Se connecter
          </ButtonLink>
          <ButtonLink href="/studio" size="sm">
            Commencer
          </ButtonLink>
        </>
      }
    />
  );
}

/** En-tête de l'application (studio). */
export function AppHeader({ right }: { right: ReactNode }) {
  return (
    <Bar
      right={
        <>
          {right}
        </>
      }
    />
  );
}
