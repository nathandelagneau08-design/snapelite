"use client";

import { useRef } from "react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Appelé dès que toutes les cases sont remplies. */
  onComplete?: (value: string) => void;
  length?: number;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  label?: string;
}

/**
 * Saisie d'un code à usage unique : une case par chiffre, collage et saisie automatique (SMS, e-mail) gérés.
 * La valeur est toujours une suite de chiffres sans trou : on supprime et on insère à la position voulue.
 */
export function OtpInput({ value, onChange, onComplete, length = 6, disabled, invalid, autoFocus, label = "Code de vérification" }: Props) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  function focusAt(i: number) {
    refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();
  }

  function commit(next: string) {
    const clean = next.replace(/\D/g, "").slice(0, length);
    onChange(clean);
    if (clean.length === length) onComplete?.(clean);
    return clean;
  }

  function onInput(i: number, raw: string) {
    const typed = raw.replace(/\D/g, "");
    const at = Math.min(i, value.length);
    if (!typed) {
      // Case vidée : on retire ce chiffre.
      if (i < value.length) commit(value.slice(0, i) + value.slice(i + 1));
      return;
    }
    const replaced = i < value.length ? 1 : 0;
    const next = commit(value.slice(0, at) + typed + value.slice(at + replaced));
    focusAt(Math.min(at + typed.length, next.length === length ? length - 1 : next.length));
  }

  function onKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && i >= value.length && i > 0) {
      e.preventDefault();
      commit(value.slice(0, i - 1) + value.slice(i));
      focusAt(i - 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusAt(i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focusAt(i + 1);
    }
  }

  function onPaste(i: number, e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    e.preventDefault();
    const at = Math.min(i, value.length);
    const next = commit(value.slice(0, at) + pasted);
    focusAt(next.length >= length ? length - 1 : next.length);
  }

  return (
    <div role="group" aria-label={label} className="flex items-center justify-center">
      {Array.from({ length }, (_, i) => {
        const filled = i < value.length;
        const active = i === Math.min(value.length, length - 1);
        return (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            autoFocus={autoFocus && i === 0}
            aria-label={`Chiffre ${i + 1} sur ${length}`}
            maxLength={length}
            disabled={disabled}
            value={value[i] ?? ""}
            onChange={(e) => onInput(i, e.target.value)}
            onKeyDown={(e) => onKeyDown(i, e)}
            onPaste={(e) => onPaste(i, e)}
            onFocus={(e) => e.target.select()}
            className={[
              "h-[60px] w-[46px] rounded-[14px] bg-surface text-center text-[26px] font-semibold tabular-nums text-ink caret-violet transition-[box-shadow,transform] duration-200 focus:outline-none sm:h-[68px] sm:w-[54px]",
              i > 0 && i % 3 === 0 ? "ml-4 sm:ml-5" : i > 0 ? "ml-1.5 sm:ml-2" : "",
              invalid
                ? "shadow-[0_0_0_1.5px_var(--color-danger)]"
                : filled
                  ? "shadow-[0_0_0_1.5px_rgba(124,92,255,0.7),0_0_20px_-6px_rgba(124,92,255,0.8)]"
                  : active
                    ? "shadow-[0_0_0_2px_var(--color-violet),0_0_28px_-4px_rgba(124,92,255,0.9)]"
                    : "shadow-[0_0_0_1px_var(--color-line-strong)]",
              invalid ? "" : "focus:shadow-[0_0_0_2px_var(--color-violet),0_0_28px_-4px_rgba(124,92,255,0.9)]",
            ].join(" ")}
          />
        );
      })}
    </div>
  );
}
