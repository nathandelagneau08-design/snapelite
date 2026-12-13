import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: `Confidentialité — ${BRAND}` };

export default function Confidentialite() {
  return (
    <LegalPage title="Politique de confidentialité" updated={LEGAL.updated}>
      <section>
        <h2>Qui est responsable de tes données ?</h2>
        <p>
          {LEGAL.publisher} ({LEGAL.address}) est responsable du traitement. Contact : {LEGAL.email}.
        </p>
      </section>
      <section>
        <h2>Les données que nous traitons</h2>
        <ul>
          <li>
            <strong>Compte</strong> : nom, pseudo, avatar et adresse e-mail fournis par GitHub quand tu te connectes.
          </li>
          <li>
            <strong>Photos et demandes</strong> : la photo que tu importes, ta demande écrite, et l&apos;image retouchée générée.
          </li>
          <li>
            <strong>Abonnement</strong> : offre, période, nombre de retouches utilisées, identifiants clients Stripe. Ton numéro de carte
            est saisi chez Stripe et ne nous est jamais transmis.
          </li>
        </ul>
      </section>
      <section>
        <h2>Pourquoi, et sur quelle base</h2>
        <ul>
          <li>Fournir le service que tu demandes (exécution du contrat) : te connecter, retoucher, facturer.</li>
          <li>Sécuriser le service et limiter les abus (intérêt légitime).</li>
          <li>Respecter nos obligations comptables : les factures sont conservées pendant la durée légale.</li>
        </ul>
        <p>Tes photos ne sont ni vendues, ni publiées, ni utilisées pour entraîner un modèle de notre part.</p>
      </section>
      <section>
        <h2>Qui les reçoit</h2>
        <ul>
          <li>
            <strong>Google (Gemini)</strong> : reçoit ta photo et ta demande pour réaliser la retouche. Ces données peuvent être traitées
            hors de l&apos;Union européenne.
          </li>
          <li>
            <strong>Supabase</strong> : base de données, connexion et stockage privé de tes images.
          </li>
          <li>
            <strong>Stripe</strong> : paiement et facturation.
          </li>
          <li>
            <strong>GitHub</strong> : connexion à ton compte.
          </li>
          <li>
            <strong>Hébergeur du site</strong> : {LEGAL.host}.
          </li>
        </ul>
        <p>Certains de ces prestataires sont situés hors de l&apos;Union européenne ; ils s&apos;appuient sur des garanties contractuelles adaptées (clauses contractuelles types).</p>
      </section>
      <section>
        <h2>Combien de temps</h2>
        <p>
          Tes photos et ton historique sont conservés jusqu&apos;à la suppression de ton compte. Les factures sont conservées par Stripe
          pendant la durée légale.
        </p>
      </section>
      <section>
        <h2>Tes droits</h2>
        <p>
          Tu peux accéder à tes données, les corriger, les exporter, t&apos;opposer à leur traitement ou les faire effacer. La suppression
          est immédiate et autonome : menu de ton compte, puis « Supprimer mon compte » (abonnement résilié, photos et compte effacés). Pour
          toute autre demande, écris à {LEGAL.email}. Tu peux aussi saisir la CNIL (cnil.fr).
        </p>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>
          {BRAND} n&apos;utilise que des cookies indispensables au fonctionnement : ta session de connexion, et le choix du thème clair ou
          sombre. Aucun cookie publicitaire ni de mesure d&apos;audience : aucun bandeau de consentement n&apos;est donc nécessaire.
        </p>
      </section>
    </LegalPage>
  );
}
