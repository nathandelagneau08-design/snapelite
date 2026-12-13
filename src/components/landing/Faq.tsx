
const QUESTIONS = [
  {
    q: "Combien de temps prend une retouche ?",
    a: "Environ quarante secondes. La photo est d'abord analysée (lumière, perspective, échelle), puis l'objet est généré et réinséré dans ton image.",
  },
  {
    q: "Mon visage ou le décor vont-ils changer ?",
    a: "Non. Seule la zone liée à ta demande est remplacée. Tout le reste est ta photo d'origine, pixel pour pixel.",
  },
  {
    q: "Qu'est-ce que je peux ajouter ?",
    a: "Montres, voitures, sacs, bijoux, lunettes… Nomme le modèle exact pour un résultat fidèle : « Rolex Submariner verte », « Porsche 911 GT3 RS gris craie ».",
  },
  {
    q: "Le format de ma photo est-il conservé ?",
    a: "Oui : mêmes dimensions, même cadrage, en JPEG haute qualité. Le fichier est prêt à être publié.",
  },
  {
    q: "Que deviennent mes photos ?",
    a: `Ta photo est envoyée au modèle d'image de Google (Gemini) le temps de la retouche. Le résultat est conservé dans ton espace privé, visible de toi seul, jusqu'à la suppression de ton compte. Rien n'est publié.`,
  },
  {
    q: "Pourquoi faut-il un compte ?",
    a: "Le compte protège tes photos et ton abonnement : seules les personnes connectées peuvent lancer une retouche, et toi seul retrouves tes résultats. Il suffit d'un e-mail et d'un mot de passe.",
  },
];

export function Faq() {
  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
      <div className="lg:col-span-5">
        <p className="text-eyebrow text-muted">Questions</p>
        <h2 className="mt-4 text-title text-ink">
          Ce qu&apos;on nous
          <br />
          demande <span className="bg-gradient-to-r from-coral to-violet bg-clip-text text-transparent">souvent</span>.
        </h2>
      </div>
      <div className="lg:col-span-6 lg:col-start-7">
        {QUESTIONS.map((item) => (
          <details key={item.q} className="group border-t border-line last:border-b [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-[17px] font-medium tracking-[-0.015em] text-ink transition-colors hover:text-ink-2">
              {item.q.replace(" ?", " ?")}
              <span
                aria-hidden
                className="relative h-3 w-3 shrink-0 text-muted transition-transform duration-300 ease-out-soft group-open:rotate-45"
              >
                <span className="absolute top-1/2 left-0 h-px w-3 -translate-y-1/2 bg-current" />
                <span className="absolute top-0 left-1/2 h-3 w-px -translate-x-1/2 bg-current" />
              </span>
            </summary>
            <p className="max-w-lg animate-rise pb-7 text-[15px] leading-relaxed text-muted">{item.a.replace(/ ([:;?!»])/g, " $1").replace(/« /g, "« ")}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
