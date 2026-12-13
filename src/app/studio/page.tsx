import type { Metadata } from "next";
import { AppHeader } from "@/components/Header";
import { BillingBadge } from "@/components/BillingBadge";
import { Studio } from "@/components/Studio";
import { UserMenu } from "@/components/UserMenu";
import { Reveal } from "@/components/ui/Reveal";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Studio — ${BRAND}` };

/** Accès réservé : proxy.ts redirige vers /connexion sans session, et /api/edit revérifie. */
export default function StudioPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader
        right={
          <>
            <BillingBadge />
            <UserMenu />
          </>
        }
      />
      <main className="w-full flex-1 px-4 pt-6 pb-20 sm:px-8 sm:pt-10">
        <Reveal>
          <Studio />
        </Reveal>
      </main>
    </div>
  );
}
