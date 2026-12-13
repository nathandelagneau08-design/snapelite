/**
 * Informations légales de l'éditeur, affichées dans les mentions légales, les CGV et la politique de confidentialité.
 * À COMPLÉTER AVANT LA MISE EN LIGNE : remplace chaque valeur « À COMPLÉTER » par tes vraies informations.
 */
export const LEGAL = {
  /** Nom de l'éditeur : ton nom si micro-entrepreneur, sinon la raison sociale. */
  publisher: "À COMPLÉTER (nom ou raison sociale)",
  /** Forme juridique, ex. « Entrepreneur individuel », « SAS au capital de 1 000 € ». */
  status: "À COMPLÉTER (forme juridique)",
  address: "À COMPLÉTER (adresse postale)",
  siret: "À COMPLÉTER (n° SIRET)",
  vat: "À COMPLÉTER (n° de TVA, ou « TVA non applicable, art. 293 B du CGI »)",
  email: "À COMPLÉTER (e-mail de contact)",
  director: "À COMPLÉTER (directeur de la publication)",
  /** Hébergeur du site, ex. « Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis ». */
  host: "À COMPLÉTER (hébergeur du site)",
  /** Date de dernière mise à jour des textes. */
  updated: "À COMPLÉTER (date)",
};

export const isLegalComplete = !Object.values(LEGAL).some((v) => v.startsWith("À COMPLÉTER"));
