import StudyPage, { studyMetadata, studyParams } from "@/components/study-page";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 3600;
// Leave dynamicParams on: with it off, publishing from the admin turns these pages
// into 404s until the next deploy. Unknown slugs get notFound() from the page.

export const generateStaticParams = studyParams;

export async function generateMetadata({ params }: Props) {
  return studyMetadata("ar", (await params).slug);
}

export default async function Page({ params }: Props) {
  return <StudyPage lang="ar" slug={(await params).slug} />;
}
