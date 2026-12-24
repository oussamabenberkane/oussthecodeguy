import { redirect } from "next/navigation";
import { isCmsAdmin } from "@/lib/cms-auth";
import { listEntries, missingEntries } from "@/lib/cms";
import AdminShell from "../shell";
import ContentWorkspace from "./workspace";
import "./content.css";

export const dynamic = "force-dynamic";

export default async function ContentPage() {
  if (!(await isCmsAdmin())) redirect("/admin");
  const [entries, missing] = await Promise.all([
    listEntries().catch(() => null),
    missingEntries().catch(() => []),
  ]);
  return (
    <AdminShell active="content">
      <ContentWorkspace initialEntries={entries} missing={missing.length} />
    </AdminShell>
  );
}
