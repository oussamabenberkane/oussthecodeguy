import { AboutPage } from "@/components/section-pages";
import { sectionMetadata } from "@/lib/seo";

export const revalidate = 3600;
export const metadata = sectionMetadata("ar", "about");

export default function Page() {
  return <AboutPage lang="ar" />;
}
