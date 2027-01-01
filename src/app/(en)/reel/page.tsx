import ReelPage, { reelMetadata } from "@/components/reel-page";

export const revalidate = 3600;
export const metadata = reelMetadata("en");

export default function Page() {
  return <ReelPage lang="en" />;
}
