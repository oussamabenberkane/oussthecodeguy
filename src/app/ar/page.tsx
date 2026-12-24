import HomePage from "@/components/home/home-page";

// Rebuilt when something is published in /admin/content; hourly as a fallback.
export const revalidate = 3600;

export default function Page() {
  return <HomePage lang="ar" />;
}
