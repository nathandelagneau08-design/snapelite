import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "inverse" | "cta";
type Size = "sm" | "md" | "lg";

const BASE =
  "group inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium tracking-[-0.01em] " +
  "transition-[background-color,color,box-shadow,transform,opacity] duration-200 ease-out-soft active:scale-[0.98] " +
  "disabled:pointer-events-none disabled:opacity-40";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-violet text-white hover:bg-violet-deep",
  secondary: "text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)] hover:bg-canvas-2 hover:shadow-[inset_0_0_0_1px_var(--color-faint)]",
  ghost: "text-muted hover:text-ink",
  cta: "bg-gradient-to-b from-[#7df3ff] to-[#2f8dff] text-[#04112a] font-semibold shadow-[0_0_30px_-4px_rgba(79,227,255,0.65),inset_0_1px_0_rgba(255,255,255,0.5)] hover:-translate-y-0.5 hover:shadow-[0_0_44px_-2px_rgba(79,227,255,0.85),inset_0_1px_0_rgba(255,255,255,0.5)]",
  inverse: "bg-night-fg text-night hover:bg-night-fg/90",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3.5 text-[13px]",
  md: "h-10 px-5 text-[14px]",
  lg: "h-12 px-6 text-[15px]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra = "") {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}

interface StyleProps {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant, size, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & StyleProps) {
  return <button type="button" {...rest} className={buttonClass(variant, size, className)} />;
}

export function ButtonLink({
  variant,
  size,
  className = "",
  href,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & StyleProps & { href: string }) {
  return <Link href={href} {...rest} className={buttonClass(variant, size, className)} />;
}

/** Petite flèche qui glisse au survol du parent `.group`. */
export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
      className={`transition-transform duration-300 ease-out-soft group-hover:translate-x-0.5 ${className}`}
    >
      <path d="M3 8h9.5M8.5 4l4 4-4 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function GitHubMark({ className = "" }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className={className} fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
