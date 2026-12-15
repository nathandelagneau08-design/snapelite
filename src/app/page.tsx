/* eslint-disable @next/next/no-img-element -- visuels statiques de démonstration */
import Link from "next/link";
import { ShowcaseCard } from "@/components/landing/ShowcaseCard";
import { Faq } from "@/components/landing/Faq";
import { Reveal } from "@/components/ui/Reveal";
import { Arrow, ButtonLink } from "@/components/ui/Button";
import { BRAND, NAV_LINKS } from "@/lib/brand";

const SHOWCASE = [
  { id: "s-adidas", title: "Louis Vuitton Trainer", ask: "Remplace mes Adidas par des Louis Vuitton Trainer" },
  { id: "w-daytona", title: "Rolex Daytona", ask: "Ajoute une Rolex Daytona à mon poignet droit" },
  { id: "c-parking", title: "Ferrari 296 GTB", ask: "Remplace la Clio blanche par une Ferrari 296 GTB rouge" },
  { id: "b-cafe", title: "Hermès Birkin 30", ask: "Remplace le sac par un Hermès Birkin 30 gold" },
  { id: "w-window", title: "Patek Nautilus", ask: "Ajoute une Patek Philippe Nautilus à mon poignet" },
  { id: "c-driveway", title: "Porsche 911 GT3 RS", ask: "Remplace la voiture par une Porsche 911 GT3 RS" },
];

const STEPS = [
  { n: "01", title: "Glisse ta photo", text: "Une photo de toi, de ta voiture, de ta pièce. N'importe laquelle." },
  { n: "02", title: "Dis ce que tu veux", text: "Une phrase suffit : « une Rolex Daytona au poignet droit »." },
  { n: "03", title: "Télécharge", text: "Même format, même résolution. Seule la zone demandée change." },
];

const STATS = [
  { value: "40 s", label: "par retouche" },
  { value: "100 %", label: "de ta photo d'origine conservée" },
  { value: "0", label: "recadrage ou perte de qualité" },
];

const GRADIENT = "bg-gradient-to-r from-coral via-[#c25cff] to-violet bg-clip-text text-transparent";
const GLASS = "rounded-[24px] bg-white/[0.04] ring-1 ring-white/10 backdrop-blur";

export default function Home() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-canvas">
      {/* Lueurs d'arrière-plan */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[900px] overflow-hidden">
        <div className="absolute top-[320px] left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-violet/35 blur-[140px]" />
        <div className="absolute top-[380px] left-[8%] h-[420px] w-[420px] rounded-full bg-coral/30 blur-[130px]" />
        <div className="absolute top-[200px] right-[6%] h-[360px] w-[360px] rounded-full bg-glow/15 blur-[120px]" />
      </div>

      <header className="relative z-20 mx-auto flex h-16 w-full max-w-[1100px] items-center justify-between px-5 sm:px-8">
        <Link href="/" className="text-[20px] font-semibold tracking-[-0.04em] text-ink">
          {BRAND}
        </Link>
        <nav aria-label="Navigation principale" className="hidden items-center gap-9 md:flex">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="text-[13px] text-muted transition-colors hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ButtonLink href="/connexion" variant="ghost" size="sm" className="max-[400px]:hidden">
            Se connecter
          </ButtonLink>
          <ButtonLink href="/studio" variant="secondary" size="sm">
            Commencer
          </ButtonLink>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {/* ───────── Hero ───────── */}
        <section className="mx-auto max-w-[1100px] px-5 pt-16 text-center sm:px-8 sm:pt-24">
          <Reveal>
            <p className="mx-auto inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-4 py-1.5 text-[12px] text-ink-2 ring-1 ring-white/10">
              <span className="h-1.5 w-1.5 rounded-full bg-glow shadow-[0_0_8px_var(--color-glow)]" /> Retouche photo · ultra-réaliste
            </p>
            <h1 className="mt-8 text-[clamp(3rem,8.5vw,7rem)] leading-[0.95] font-semibold tracking-[-0.055em] text-ink">
              Ajoute le <span className={GRADIENT}>luxe</span>.
              <br />
              Garde le réel.
            </h1>
            <p className="mx-auto mt-7 max-w-[34rem] text-[clamp(1rem,1.5vw,1.2rem)] leading-relaxed text-muted">
              Une Rolex au poignet, une Ferrari dans l&apos;allée, un Birkin à la main. Tu écris une phrase, SnapElite s&apos;occupe du reste, sans
              toucher au reste de ta photo.
            </p>
            <div className="mt-10 flex flex-col items-center gap-4">
              <ButtonLink href="/studio" variant="cta" size="lg" className="h-14 px-9 text-[16px]">
                Générer ma première photo <Arrow />
              </ButtonLink>
              <p className="text-[12px] text-faint">Crée ton compte en quelques secondes avec ton e-mail.</p>
            </div>
          </Reveal>

          {/* Fenêtre d'aperçu */}
          <Reveal delay={150} className="relative mx-auto mt-16 max-w-[900px] sm:mt-20">
            <div className="rounded-[26px] bg-white/[0.05] p-2.5 ring-1 ring-white/15 backdrop-blur-xl [mask-image:linear-gradient(to_bottom,black_70%,transparent)] sm:p-3.5">
              <div className="grid grid-cols-2 gap-2.5 overflow-hidden rounded-[18px] bg-canvas-2 p-2.5 sm:gap-3.5 sm:p-3.5">
                <figure className="relative overflow-hidden rounded-[12px]">
                  <img src="/gallery/c-parking-before.jpg" alt="Photo d'origine" className="block aspect-[3/4] w-full object-cover" />
                  <figcaption className="absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">Avant</figcaption>
                </figure>
                <figure className="relative overflow-hidden rounded-[12px]">
                  <img src="/gallery/c-parking-after.jpg" alt="Après la retouche" className="block aspect-[3/4] w-full object-cover" />
                  <figcaption className="absolute top-3 left-3 rounded-full bg-glow px-2.5 py-1 text-[11px] font-semibold text-[#04112a]">Après</figcaption>
                  <span className="absolute right-3 bottom-3 left-3 hidden rounded-xl sm:block bg-black/65 px-3 py-2 text-left text-[12px] leading-snug text-white backdrop-blur sm:px-4 sm:py-2.5 sm:text-[13px]">
                    «&nbsp;Remplace la Clio blanche par une Ferrari 296 GTB rouge&nbsp;»
                  </span>
                </figure>
              </div>
            </div>
          </Reveal>
        </section>

        {/* ───────── Résultats ───────── */}
        <section id="exemples" className="mx-auto max-w-[1100px] px-5 pt-12 pb-24 sm:px-8 sm:pt-20 sm:pb-32">
          <Reveal className="text-center">
            <h2 className="text-[clamp(2rem,5vw,3.75rem)] leading-none font-semibold tracking-[-0.045em] text-ink">
              Une phrase. <span className={GRADIENT}>Un résultat bluffant.</span>
            </h2>
          </Reveal>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SHOWCASE.map((s, i) => (
              <Reveal key={s.id} delay={(i % 3) * 80}>
                <ShowcaseCard id={s.id} title={s.title} ask={s.ask} />
              </Reveal>
            ))}
          </div>
        </section>

        {/* ───────── Fonctionnement ───────── */}
        <section id="fonctionnement" className="mx-auto max-w-[1100px] px-5 pb-24 sm:px-8 sm:pb-32">
          <Reveal className="text-center">
            <h2 className="text-[clamp(2rem,5vw,3.75rem)] leading-none font-semibold tracking-[-0.045em] text-ink">
              Simple comme <span className={GRADIENT}>1, 2, 3</span>.
            </h2>
          </Reveal>
          <div className="mt-14 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 100}>
                <div className={`${GLASS} h-full p-8`}>
                  <span className={`text-[44px] leading-none font-semibold tracking-[-0.05em] ${GRADIENT}`}>{s.n}</span>
                  <h3 className="mt-8 text-[22px] font-semibold tracking-[-0.03em] text-ink">{s.title}</h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted">{s.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ───────── Chiffres ───────── */}
        <section className="mx-auto max-w-[1100px] px-5 pb-24 sm:px-8 sm:pb-32">
          <div className={`${GLASS} grid gap-10 p-10 sm:grid-cols-3 sm:p-14`}>
            {STATS.map((s) => (
              <Reveal key={s.value}>
                <p className={`text-[clamp(3rem,6vw,4.75rem)] leading-none font-semibold tracking-[-0.05em] ${GRADIENT}`}>{s.value}</p>
                <p className="mt-3 max-w-[14rem] text-[14px] leading-snug text-muted">{s.label}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ───────── Questions ───────── */}
        <section id="questions" className="mx-auto max-w-[1100px] px-5 pb-24 sm:px-8 sm:pb-32">
          <Faq />
        </section>

        {/* ───────── Appel final ───────── */}
        <section className="relative mx-auto max-w-[1100px] px-5 pb-24 text-center sm:px-8">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto h-72 w-[70%] -translate-y-1/2 rounded-full bg-violet/30 blur-[120px]" />
          <Reveal className="relative">
            <h2 className="text-[clamp(2.5rem,6.5vw,5rem)] leading-[0.95] font-semibold tracking-[-0.05em] text-ink">
              Ta prochaine photo
              <br />
              <span className={GRADIENT}>commence ici.</span>
            </h2>
            <div className="mt-10 flex justify-center">
              <ButtonLink href="/studio" variant="cta" size="lg" className="h-14 px-9 text-[16px]">
                Générer ma première photo <Arrow />
              </ButtonLink>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-[1100px] px-5 pb-10 sm:px-8">
        <div className="flex flex-col gap-3 border-t border-line pt-6 text-[12px] text-faint sm:flex-row sm:justify-between">
          <span className="flex flex-wrap gap-x-5 gap-y-1">
            <span>© {BRAND}</span>
            <Link href="/mentions-legales" className="hover:text-ink">Mentions légales</Link>
            <Link href="/cgv" className="hover:text-ink">Conditions de vente</Link>
            <Link href="/confidentialite" className="hover:text-ink">Confidentialité</Link>
          </span>
          <span>Tes photos restent privées. Tu peux supprimer ton compte à tout moment.</span>
        </div>
      </footer>
    </div>
  );
}
