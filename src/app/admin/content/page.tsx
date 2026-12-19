import { redirect } from "next/navigation";
import { isCmsAdmin } from "@/lib/cms-auth";
import { listEntries } from "@/lib/cms";
import ContentWorkspace from "./workspace";
import "./content.css";

export const dynamic = "force-dynamic";

export default async function ContentPage() {
  if (!(await isCmsAdmin())) redirect("/admin");
  const entries = await listEntries().catch(() => null);
  return <ContentWorkspace initialEntries={entries} />;
}
