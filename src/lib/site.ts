/** Adresse publique du site (sans slash final). En production : NEXT_PUBLIC_SITE_URL=https://ton-domaine.com */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3200").replace(/\/+$/, "");
