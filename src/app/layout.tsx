import type { Metadata, Viewport } from "next";
import "./globals.css";

const SITE = "https://oussamabenberkane.com";
const TITLE = "Oussama Benberkane — Full-Stack Engineer · AI & Automation";
const DESC =
  "Full-stack engineer based in Béjaïa, Algeria — Next.js and Spring Boot platforms, AI integration and automation. Available for remote work globally.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  metadataBase: new URL(SITE),
  alternates: { canonical: "/" },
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
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Oussama Benberkane — Full-Stack Engineer · AI & Automation",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESC,
    creator: "@oussbytheway",
    images: ["/og.png"],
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
    { media: "(prefers-color-scheme: light)", color: "#F8F8FA" },
    { media: "(prefers-color-scheme: dark)", color: "#121118" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
