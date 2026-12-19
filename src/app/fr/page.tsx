import type { Metadata } from "next";
import Portfolio from "../portfolio2";
export const metadata: Metadata = {
 title: "Oussama Benberkane — Ingénieur logiciel, IA et produits numériques", description: "Ingénieur multidisciplinaire spécialisé dans les systèmes backend, le cloud et les produits numériques intégrant l’intelligence artificielle.",
 alternates: { canonical: "/fr", languages: { en: "/", fr: "/fr", ar: "/ar", "x-default": "/" } },
 openGraph: { title: "Oussama Benberkane — Ingénieur logiciel, IA et produits numériques", description: "Ingénieur multidisciplinaire spécialisé dans les systèmes backend, le cloud et les produits numériques intégrant l’intelligence artificielle.", url: "/fr", locale: "fr_FR", type: "website", images: ["/ouss-office.png"] },
 twitter: { card: "summary_large_image", title: "Oussama Benberkane — Ingénieur logiciel, IA et produits numériques", description: "Ingénieur multidisciplinaire spécialisé dans les systèmes backend, le cloud et les produits numériques intégrant l’intelligence artificielle.", images: ["/ouss-office.png"] }
};
export default function Page(){return <Portfolio initialLang="fr"/>;}
