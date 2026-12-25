import { redirect } from "next/navigation";
import { isCmsAdmin } from "@/lib/cms-auth";
import { listEntries, missingEntries } from "@/lib/cms";
import { builtinContent, siteContent } from "@/lib/site-content";
import AdminShell from "../shell";
import ContentWorkspace from "./workspace";
import "./content.css";

export const dynamic = "force-dynamic";

export default async function ContentPage() {
  if (!(await isCmsAdmin())) redirect("/admin");
  const [entries, missing, content] = await Promise.all([
    listEntries().catch(() => null),
    missingEntries().catch(() => []),
    siteContent().catch(() => builtinContent),
  ]);
  return (
    <AdminShell active="content">
      <ContentWorkspace initialEntries={entries} missing={missing.length}
        projects={content.projects.map(({ slug, title }) => ({ slug, title }))} />
    </AdminShell>
  );
}
