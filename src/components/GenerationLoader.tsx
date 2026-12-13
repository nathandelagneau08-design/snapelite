"use client";

const STATUSES = [
  "Lecture de la lumière",
  "Analyse de la scène",
  "Mise à l'échelle réelle",
  "Placement de l'objet",
  "Accord des reflets",
  "Dernières finitions",
];

/** Estimation de l'avancement : monte vite puis se stabilise vers 96 % (la durée réelle varie). */
function progress(seconds: number) {
  return Math.min(96, Math.round(96 * (1 - Math.exp(-seconds / 32))));
}

/** Anneau de chargement : deux arcs lumineux qui tournent, un cœur qui respire, l'avancement au centre. */
export function GenerationLoader({ seconds }: { seconds: number }) {
  const pct = progress(seconds);
  const R = 74;
  const C = 2 * Math.PI * R;

  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center text-center">
      <div className="relative h-[200px] w-[200px]">
        <div aria-hidden className="absolute inset-4 animate-pulse-glow rounded-full bg-violet/40 blur-2xl" />
        <div aria-hidden className="absolute inset-10 animate-pulse-glow rounded-full bg-glow/25 blur-2xl [animation-delay:1s]" />

        <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90">
          <defs>
            <linearGradient id="ring-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ff5d8f" />
              <stop offset="1" stopColor="#7c5cff" />
            </linearGradient>
            <linearGradient id="ring-b" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#4fe3ff" />
              <stop offset="1" stopColor="#7c5cff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <circle cx="100" cy="100" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
          {/* Avancement */}
          <circle
            cx="100"
            cy="100"
            r={R}
            fill="none"
            stroke="url(#ring-a)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - pct / 100)}
            className="transition-[stroke-dashoffset] duration-1000 ease-out"
          />
        </svg>

        {/* Arcs en rotation */}
        <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full animate-spin-slow">
          <circle cx="100" cy="100" r="90" fill="none" stroke="url(#ring-b)" strokeWidth="2" strokeLinecap="round" strokeDasharray="120 446" />
        </svg>
        <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full animate-spin-reverse">
          <circle cx="100" cy="100" r="58" fill="none" stroke="url(#ring-a)" strokeWidth="2" strokeLinecap="round" strokeDasharray="70 295" opacity="0.8" />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[44px] leading-none font-semibold tracking-[-0.05em] text-white tabular-nums">
            {pct}
            <span className="ml-0.5 text-[18px] font-medium text-white/60">%</span>
          </span>
        </div>
      </div>

      <p key={Math.floor(seconds / 5)} className="mt-6 animate-rise text-[17px] font-medium tracking-[-0.02em] text-white">
        {STATUSES[Math.floor(seconds / 5) % STATUSES.length]}…
      </p>
      <p className="mt-1.5 text-[12px] text-white/55">Environ 40 secondes · garde cette page ouverte</p>
    </div>
  );
}
