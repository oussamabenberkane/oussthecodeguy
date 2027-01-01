import ReelPage, { reelMetadata } from "@/components/reel-page";

export const revalidate = 3600;
export const metadata = reelMetadata("ar");

export default function Page() {
  return <ReelPage lang="ar" />;
}
