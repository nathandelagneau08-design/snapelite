import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";
import { PLANS } from "@/lib/plans";

export const metadata: Metadata = { title: `Conditions générales de vente — ${BRAND}` };

export default function Cgv() {
  return (
    <LegalPage title="Conditions générales de vente" updated={LEGAL.updated}>
      <section>
        <h2>1. Le service</h2>
        <p>
          {BRAND} est un service en ligne de retouche photo par intelligence artificielle : l&apos;utilisateur importe une photo, décrit
          une modification, et reçoit une image retouchée. Le service est fourni par {LEGAL.publisher} (voir les{" "}
          <Link href="/mentions-legales">mentions légales</Link>).
        </p>
      </section>
      <section>
        <h2>2. Offres et prix</h2>
        <p>Le service nécessite un abonnement mensuel, sans essai gratuit :</p>
        <ul>
          {PLANS.map((p) => (
            <li key={p.id}>
              <strong>{p.name}</strong> : {p.price} TTC par mois, {p.quota} retouches par mois.
            </li>
          ))}
        </ul>
        <p>
          Les retouches non utilisées pendant un mois ne sont pas reportées. Une retouche qui échoue n&apos;est pas décomptée. Les prix
          peuvent évoluer ; le tarif en vigueur à la souscription s&apos;applique jusqu&apos;à la fin de la période en cours.
        </p>
      </section>
      <section>
        <h2>3. Paiement et renouvellement</h2>
        <p>
          Le paiement est réalisé par carte via Stripe, prestataire de paiement sécurisé : {BRAND} ne voit ni ne conserve ton numéro de
          carte. L&apos;abonnement est reconduit tacitement chaque mois jusqu&apos;à sa résiliation.
        </p>
      </section>
      <section>
        <h2>4. Résiliation</h2>
        <p>
          Tu peux résilier à tout moment depuis « Gérer mon abonnement » dans le menu de ton compte. La résiliation prend effet à la fin
          de la période déjà payée, que tu peux utiliser jusqu&apos;au bout. Aucun remboursement au prorata n&apos;est dû pour la période
          entamée.
        </p>
      </section>
      <section>
        <h2>5. Droit de rétractation</h2>
        <p>
          Conformément à l&apos;article L221-28 du Code de la consommation, le droit de rétractation ne s&apos;applique pas aux services
          pleinement exécutés avant la fin du délai de 14 jours, ni aux contenus numériques fournis immédiatement, lorsque
          l&apos;utilisateur a demandé l&apos;exécution immédiate et renoncé à ce droit. Cette demande et cette renonciation sont
          recueillies avant le paiement.
        </p>
      </section>
      <section>
        <h2>6. Règles d&apos;usage</h2>
        <p>Tu t&apos;engages à n&apos;importer que des photos dont tu disposes des droits, et à ne pas utiliser le service pour :</p>
        <ul>
          <li>retoucher le corps ou le visage d&apos;une personne sans son accord, ou produire du contenu intime ou dégradant ;</li>
          <li>tromper autrui de façon préjudiciable (fausse preuve, usurpation d&apos;identité, escroquerie) ;</li>
          <li>produire un contenu illégal, haineux, ou impliquant des mineurs.</li>
        </ul>
        <p>Le service peut suspendre un compte qui ne respecte pas ces règles, sans remboursement.</p>
      </section>
      <section>
        <h2>7. Résultat et responsabilité</h2>
        <p>
          Le résultat dépend d&apos;un modèle d&apos;intelligence artificielle : il peut différer de ce que tu attendais, et la fidélité à un
          modèle précis n&apos;est pas garantie. {BRAND} s&apos;engage à fournir le service avec soin, sans garantie de disponibilité
          permanente. Dans les limites autorisées par la loi, la responsabilité de l&apos;éditeur est limitée au montant payé sur les
          douze derniers mois. Ces limites ne s&apos;appliquent pas lorsque la loi l&apos;interdit, notamment à l&apos;égard des consommateurs.
        </p>
      </section>
      <section>
        <h2>8. Données personnelles</h2>
        <p>
          Le traitement de tes données est décrit dans la <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>
      </section>
      <section>
        <h2>9. Médiation et droit applicable</h2>
        <p>
          Ces conditions sont soumises au droit français. En cas de litige, contacte d&apos;abord {LEGAL.email}. Tu peux ensuite recourir
          gratuitement à un médiateur de la consommation ; la liste est disponible sur le site de la Commission d&apos;évaluation et de
          contrôle de la médiation de la consommation.
        </p>
      </section>
    </LegalPage>
  );
}
