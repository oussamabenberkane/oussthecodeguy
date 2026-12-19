import type { Metadata, Viewport } from "next";
import "./globals.css";

const SITE = "https://oussamabenberkane.com";
const TITLE = "Oussama Benberkane — Software Engineer, AI & Product Builder";
const DESC =
  "Multidisciplinary engineer and AI product builder working across backend systems, cloud infrastructure, and full-stack digital products.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  metadataBase: new URL(SITE),
  alternates: { canonical: "/", languages: { en: "/", fr: "/fr", ar: "/ar", "x-default": "/" } },
  keywords: [
    "Oussama Benberkane",
    "oussamabenberkane",
    "software engineer",
    "backend engineer",
    "full stack developer",
    "Java",
    "Spring Boot",
    "TypeScript",
    "React",
    "Next.js",
    "Django",
    "Python",
    "PostgreSQL",
    "AWS",
    "Algeria",
    "Béjaïa",
    "remote engineer",
    "AI integration",
    "product engineer",
    "portfolio",
  ],
  authors: [{ name: "Oussama Benberkane", url: SITE }],
  creator: "Oussama Benberkane",
  openGraph: {
    title: TITLE,
    description: DESC,
    url: SITE,
    siteName: "oussamabenberkane.com",
    locale: "en_US",
    type: "website",
    images: [
      { 
        url: "/ouss-office.png",
        width: 1672,
        height: 941,
        alt: "Oussama Benberkane — Full-Stack Engineer · AI & Automation",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESC,
    creator: "@oussbytheway",
    images: ["/ouss-office.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f1f5fb" },
    { media: "(prefers-color-scheme: dark)", color: "#040a14" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full"><script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify({"@context":"https://schema.org","@type":"Person",name:"Oussama Benberkane",url:SITE,jobTitle:"Software Engineer",sameAs:["https://github.com/oussamabenberkane","https://www.linkedin.com/in/oussama-benberkane/"],knowsAbout:["Software engineering","Cloud infrastructure","Artificial intelligence"]})}}/>{children}</body>
    </html>
  );
}
