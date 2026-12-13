import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Header";
import { ResetPassword } from "@/components/ResetPassword";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Nouveau mot de passe — ${BRAND}`, robots: { index: false } };

export default function ReinitialiserPage() {
  return (
    <div className="flex min-h-screen flex-col px-6 py-6 sm:px-10">
      <Link href="/">
        <Wordmark />
      </Link>
      <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-16">
        <h1 className="text-[36px] leading-[1.05] font-medium tracking-[-0.04em] text-ink">Nouveau mot de passe</h1>
        <p className="mt-3 mb-8 text-[15px] leading-relaxed text-muted">Choisis le mot de passe que tu utiliseras pour te connecter.</p>
        <ResetPassword />
      </div>
    </div>
  );
}
