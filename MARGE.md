# SnapElite — coût d'une retouche et marge

> Estimation du 13/12/2026. Les tarifs Google viennent de sources tierces qui se contredisent en partie :
> à confirmer sur https://ai.google.dev/pricing et dans Google AI Studio (page « Usage »).
> Conversion utilisée : 1 $ ≈ 0,90 € (à ajuster).

## 1. Ce que coûte une retouche

Une retouche = 3 appels Gemini :

| Appel | Taille | Rôle |
|---|---|---|
| Analyse (texte + vision) | — | rédige l'instruction (≈ 0,3 ¢) |
| Génération principale | 2K pour une photo de téléphone, 1K pour une petite photo | place l'objet |
| Passe de finition | 1K | redessine l'objet de près (petits objets seulement) |

Prix par image trouvés (1K / 2K) selon le modèle réellement facturé :

| Scénario | Image 1K | Image 2K | Retouche complète | En euros |
|---|---|---|---|---|
| Modèle économique (type « Nano Banana 2.1 ») | 3,4 ¢ | 5,0 ¢ | ≈ 8,7 ¢ | **≈ 0,08 €** |
| Modèle intermédiaire (type « Nano Banana 2 ») | 6,7 ¢ | 10,1 ¢ | ≈ 17 ¢ | **≈ 0,15 €** |
| Modèle Pro | 13,4 ¢ | 13,4 ¢ | ≈ 27 ¢ | **≈ 0,24 €** |

Sans la passe de finition (mode économique, ou gros objets), on retire environ un tiers à la moitié du coût.

**À faire :** relever dans Google AI Studio → Usage le coût réel de tes derniers jours et le diviser par le nombre de retouches. C'est le chiffre qui compte, il remplace ce tableau.

## 2. Ce que tu gardes sur chaque abonnement

Frais Stripe (cartes européennes standard) : **1,5 % + 0,25 €** par paiement.

| | Essentiel | Pro |
|---|---|---|
| Prix | 4,99 € | 14,99 € |
| Frais Stripe | 0,33 € | 0,48 € |
| Net encaissé | 4,67 € | 14,52 € |
| Retouches incluses | 10 | 40 |

Marge si le client consomme **tout** son quota :

| Coût d'une retouche | Essentiel (10) | Pro (40) |
|---|---|---|
| 0,08 € | 83 % | 78 % |
| 0,15 € | 67 % | 58 % |
| 0,24 € | 48 % | 33 % |

Un client qui n'utilise que la moitié de son quota double à peu près ta marge. Une facture de TVA (si tu y es soumis) la réduit : prix TTC → divise par 1,2.

## 3. Prix pour 80 % de marge

Règle : coût des retouches ≤ 20 % du net encaissé.

Coût maximal par retouche pour tenir 80 % :
- Essentiel : 0,2 × 4,67 / 10 = **0,093 €**
- Pro : 0,2 × 14,52 / 40 = **0,073 €**

Donc avec les prix actuels, 80 % n'est tenable que si une retouche coûte moins de ~7 centimes. Sinon, trois leviers :

| Levier | Effet |
|---|---|
| Baisser les quotas | Ex. à 0,15 €/retouche : Essentiel 5 retouches, Pro 20 retouches → ≈ 80 % |
| Monter les prix | Ex. à 0,15 €/retouche : Essentiel ≈ 8,10 €, Pro ≈ 31,50 € pour garder 10 et 40 retouches |
| Réduire le coût d'une retouche | mode économique, finition seulement quand c'est utile, 1K au lieu de 2K |

Prix par retouche à viser, frais Stripe inclus : **coût × 5 / 0,985** environ (0,15 € → 0,76 € la retouche).

## 3 bis. Le coût caché : les essais gratuits

Chaque compte gratuit coûte `3 × coût d'une retouche` sans rien rapporter (0,24 € à 0,72 € selon le modèle). Si seulement 1 inscrit sur 20 s'abonne, le coût d'acquisition par abonné est de 5 à 15 € avant le premier paiement. Réduire à **1 essai gratuit** divise ce coût par 3.

## Recommandation

1. Mesurer le coût réel d'une retouche dans AI Studio.
2. Si ≤ 0,07 € : garde les prix actuels.
3. Si 0,07 à 0,15 € : passe à Essentiel 4,99 € / 6 retouches et Pro 14,99 € / 25 retouches, et 1 essai gratuit.
4. Si > 0,15 € : mode économique par défaut (une seule génération), finition en option.

## Sources
- https://www.activepieces.com/blog/nano-banana-api-pricing-cost-per-image-in-2026.md
- https://www.myarchitectai.com/blog/nano-banana-api-pricing
- https://stripe.com/en-fr/payments/pricing

---

# Mise à jour : 2 appels par retouche, sans essai gratuit

Coût d'une retouche = 1 analyse (≈ 0,3 ¢) + 1 image (2K pour une photo de téléphone), +10 % de marge d'erreur pour les générations ratées.

| Modèle facturé | Coût par retouche |
|---|---|
| économique (type 2.1) | ≈ 0,053 € |
| intermédiaire (type 2) | ≈ 0,103 € |
| Pro | ≈ 0,135 € |

Marge si le client utilise tout son quota (Stripe déduit, hors TVA) :

| Offre | modèle éco. | intermédiaire | Pro |
|---|---|---|---|
| Essentiel 4,99 € / 10 | 89 % | 78 % | 71 % |
| Pro 14,99 € / 40 | 85 % | 72 % | 63 % |
| Essentiel 5,99 € / 10 | 91 % | 82 % | 77 % |
| Pro 14,99 € / 25 | 91 % | 82 % | 77 % |

Offres recommandées (modèle intermédiaire) : **Essentiel 5,99 € / 10 retouches, Pro 14,99 € / 25 retouches** (≈ 82 %).
Si le coût réel mesuré est de ≈ 0,05 € : garder 4,99 € / 10 et 14,99 € / 40.
