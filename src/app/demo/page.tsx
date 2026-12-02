import { WorkspaceBoard } from "@/components/WorkspaceBoard";
import { WORKSPACE_DEMO } from "@/lib/workspace-demo";

export default function DemoPage() {
  return <WorkspaceBoard data={WORKSPACE_DEMO} demo />;
}
