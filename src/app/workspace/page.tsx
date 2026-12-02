import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { WorkspaceBoard } from "@/components/WorkspaceBoard";
import { localMode, validLocalAuthorization } from "@/lib/access";
import { loadWorkspace } from "@/lib/local-workspace";

export const dynamic = "force-dynamic";
export default async function WorkspacePage() {
  if (!localMode() || !validLocalAuthorization((await headers()).get("authorization"), process.env["DECISIONHARBOR_LOCAL_PASSWORD"])) notFound();
  try {
    return <WorkspaceBoard data={await loadWorkspace()} />;
  } catch {
    return <WorkspaceBoard data={{ projects: [], decisions: [], connections: [] }} warning="Confira as variáveis e o arquivo de configuração do workspace local." />;
  }
}
