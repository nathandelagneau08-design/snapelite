"use client";

interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}

/** Sélecteur segmenté à indicateur glissant (segments de largeur égale). */
export function SegmentedControl<T extends string>({ options, value, onChange, label, className = "" }: Props<T>) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`relative inline-grid rounded-full bg-canvas-2 p-[3px] ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}
    >
      <span
        aria-hidden
        className="absolute inset-y-[3px] left-[3px] rounded-full bg-raised shadow-[0_1px_2px_rgba(26,26,24,0.08),0_0_0_0.5px_rgba(26,26,24,0.10)] transition-transform duration-300 ease-out-soft"
        style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`relative z-10 h-8 rounded-full px-4 text-[13px] font-medium tracking-[-0.01em] transition-colors duration-200 ${
              active ? "text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
