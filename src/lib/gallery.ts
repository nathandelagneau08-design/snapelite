export type GalleryCategory = "montres" | "voitures" | "sacs";

export interface GalleryItem {
  id: string;
  category: GalleryCategory;
  /** Nom court affiché sous la paire. */
  title: string;
  /** Demande exacte tapée dans le studio. */
  request: string;
}

export const CATEGORY_LABELS: Record<GalleryCategory, string> = {
  montres: "Montres",
  voitures: "Voitures",
  sacs: "Sacs",
};

/** Images : public/gallery/<id>-before.jpg et <id>-after.jpg (900 × 1200). */
export const GALLERY: GalleryItem[] = [
  { id: "w-daytona", category: "montres", title: "Rolex Daytona", request: "Ajoute une Rolex Daytona à mon poignet droit" },
  { id: "c-svj", category: "voitures", title: "Lamborghini Aventador SVJ", request: "Remplace la voiture grise par une Lamborghini SVJ" },
  { id: "b-street", category: "sacs", title: "Louis Vuitton Neverfull", request: "Remplace mon sac par un Louis Vuitton Neverfull Monogram" },
  { id: "w-cafe", category: "montres", title: "Audemars Piguet Royal Oak", request: "Ajoute une Audemars Piguet Royal Oak en acier, cadran bleu, à mon poignet" },
  { id: "c-parking", category: "voitures", title: "Ferrari 296 GTB", request: "Remplace la Clio blanche par une Ferrari 296 GTB rouge" },
  { id: "b-cafe", category: "sacs", title: "Hermès Birkin 30", request: "Remplace le sac par un Hermès Birkin 30 en cuir Togo gold" },
  { id: "w-window", category: "montres", title: "Patek Philippe Nautilus", request: "Ajoute une Patek Philippe Nautilus 5711 cadran bleu à mon poignet" },
  { id: "c-driveway", category: "voitures", title: "Porsche 911 GT3 RS", request: "Remplace la voiture par une Porsche 911 GT3 RS gris craie" },
  { id: "b-mirror", category: "sacs", title: "Chanel Classic Flap", request: "Remplace mon sac par un Chanel Classic Flap noir à chaîne dorée" },
  { id: "w-suit", category: "montres", title: "Rolex Day-Date 40", request: "Ajoute une Rolex Day-Date 40 en or jaune, cadran champagne, à mon poignet" },
  { id: "c-station", category: "voitures", title: "Rolls-Royce Cullinan", request: "Remplace la voiture par un Rolls-Royce Cullinan noir" },
  { id: "b-hand", category: "sacs", title: "Lady Dior", request: "Remplace mon sac par un Lady Dior noir en cuir cannage" },
];
