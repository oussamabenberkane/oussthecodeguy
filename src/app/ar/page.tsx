import type { Metadata } from "next";
import Portfolio from "../portfolio2";
export const metadata: Metadata = {
 title: "أسامة بن بركان — مهندس برمجيات وذكاء اصطناعي", description: "مهندس برمجيات متعدد التخصصات يعمل على الأنظمة الخلفية والبنية السحابية والمنتجات الرقمية والذكاء الاصطناعي.",
 alternates: { canonical: "/ar", languages: { en: "/", fr: "/fr", ar: "/ar", "x-default": "/" } },
 openGraph: { title: "أسامة بن بركان — مهندس برمجيات وذكاء اصطناعي", description: "مهندس برمجيات متعدد التخصصات يعمل على الأنظمة الخلفية والبنية السحابية والمنتجات الرقمية والذكاء الاصطناعي.", url: "/ar", locale: "ar_DZ", type: "website", images: ["/ouss-office.png"] },
 twitter: { card: "summary_large_image", title: "أسامة بن بركان — مهندس برمجيات وذكاء اصطناعي", description: "مهندس برمجيات متعدد التخصصات يعمل على الأنظمة الخلفية والبنية السحابية والمنتجات الرقمية والذكاء الاصطناعي.", images: ["/ouss-office.png"] }
};
export default function Page(){return <Portfolio initialLang="ar"/>;}
