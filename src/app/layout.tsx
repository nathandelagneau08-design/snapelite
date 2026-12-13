import type { Metadata } from "next";
import { Instrument_Sans, Instrument_Serif } from "next/font/google";
import { BRAND, TAGLINE } from "@/lib/brand";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const sans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
});

const serif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `${BRAND} — ${TAGLINE}`,
  description:
    "Importe une photo, décris ce que tu veux : une Rolex au poignet, une Ferrari à la place de ta voiture. Le reste de l'image ne change pas.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${sans.variable} ${serif.variable}`}>
      <head>
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
