// The 404 page's content, shared by the global one and each language's own.

import "@/app/portfolio2.css";
import "@/app/study.css";

export default function MissingPage() {
  return (
    <main className="study-page study-missing" lang="en" dir="ltr">
      <h1>Page not found</h1>
      <p className="study-intro">This page doesn’t exist, or its address has changed.</p>
      {/* A full load: each language has its own root layout. */}
      <nav>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/">Go to the home page</a>
        <a href="/fr" lang="fr">
          Accueil en français
        </a>
        <a href="/ar" lang="ar" dir="rtl">
          الصفحة الرئيسية بالعربية
        </a>
      </nav>
    </main>
  );
}
