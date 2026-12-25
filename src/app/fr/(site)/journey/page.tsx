import { JourneyPage } from "@/components/section-pages";
import { sectionMetadata } from "@/lib/seo";

export const revalidate = 3600;
export const metadata = sectionMetadata("fr", "journey");

export default function Page() {
  return <JourneyPage lang="fr" />;
}
