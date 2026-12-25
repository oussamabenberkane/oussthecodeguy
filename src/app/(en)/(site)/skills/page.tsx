import { SkillsPage } from "@/components/section-pages";
import { sectionMetadata } from "@/lib/seo";

export const revalidate = 3600;
export const metadata = sectionMetadata("en", "skills");

export default function Page() {
  return <SkillsPage lang="en" />;
}
