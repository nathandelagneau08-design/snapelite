import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: `Mentions légales — ${BRAND}` };

export default function MentionsLegales() {
  return (
    <LegalPage title="Mentions légales" updated={LEGAL.updated}>
      <section>
        <h2>Éditeur du site</h2>
        <p>
          <strong>{BRAND}</strong> est édité par {LEGAL.publisher}, {LEGAL.status}.
        </p>
        <ul>
          <li>Adresse : {LEGAL.address}</li>
          <li>SIRET : {LEGAL.siret}</li>
          <li>TVA : {LEGAL.vat}</li>
          <li>Contact : {LEGAL.email}</li>
          <li>Directeur de la publication : {LEGAL.director}</li>
        </ul>
      </section>
      <section>
        <h2>Hébergement</h2>
        <p>{LEGAL.host}</p>
      </section>
      <section>
        <h2>Propriété intellectuelle</h2>
        <p>
          Le site, sa marque, ses textes et son interface sont protégés. Les photos que tu importes et les images retouchées que tu
          obtiens restent les tiens : {BRAND} ne revendique aucun droit dessus et ne les publie pas.
        </p>
      </section>
      <section>
        <h2>Contenus générés par intelligence artificielle</h2>
        <p>
          Les retouches sont produites par un modèle d&apos;intelligence artificielle. Les objets ajoutés (montres, voitures, sacs…) sont
          des représentations générées : ils ne constituent ni des photographies de produits réels, ni une affiliation avec les marques
          citées, qui appartiennent à leurs propriétaires respectifs.
        </p>
      </section>
      <section>
        <h2>Signalement</h2>
        <p>Pour signaler un contenu ou un abus, écris à {LEGAL.email}.</p>
      </section>
    </LegalPage>
  );
}
