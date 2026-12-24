import PrivacyPage, { privacyMetadata } from "@/components/privacy-page";

export const revalidate = 3600;
export const metadata = privacyMetadata("en");

export default function Page() {
  return <PrivacyPage lang="en" />;
}
