import { Wordmark } from "@/components/Header";
import { ButtonLink } from "@/components/ui/Button";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <Link href="/">
        <Wordmark />
      </Link>
      <p className="mt-16 text-eyebrow text-muted">Erreur 404</p>
      <h1 className="mt-4 text-title text-ink">Cette page n&apos;existe pas.</h1>
      <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-muted">Le lien est peut-être erroné, ou la page a été déplacée.</p>
      <ButtonLink href="/" size="lg" className="mt-10">
        Retour à l&apos;accueil
      </ButtonLink>
    </div>
  );
}
