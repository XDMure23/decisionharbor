import { readFile } from "node:fs/promises";
import { z } from "zod";
import { projectKey, readConnectorConfig, readSource, type SourceRecord } from "./source-connectors";
import { PROVIDERS, type Decision, type Project, type WorkspaceData } from "./workspace-model";

const caseSchema = z.object({
  id: z.string().regex(/^[\w-]{1,80}$/),
  project: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(160),
  summary: z.string().trim().min(1).max(900),
  nextStep: z.string().trim().min(1).max(300),
  references: z.array(z.object({
    id: z.string().min(1).max(460),
    kind: z.enum(["record", "proposal", "approval"]),
  })).max(12),
});
type Case = z.infer<typeof caseSchema>;
const casesSchema = z.array(caseSchema).max(80).refine((items) => new Set(items.map((item) => item.id)).size === items.length);

const colors = ["#6355e8", "#188b76", "#aa5f24", "#33789b"];

/** A missing source contributes no claims, owner, due date or approval. */
export function summarizeCase(item: Case, records: Map<string, SourceRecord>): Decision {
  const projectId = projectKey(item.project);
  const used = new Set<string>();
  const evidence = item.references.flatMap((reference) => {
    const record = records.get(reference.id);
    if (!record || record.projectId !== projectId || used.has(record.id)) return [];
    used.add(record.id);
    return [{ ...record, kind: reference.kind }];
  }).sort((a, b) => b.date.localeCompare(a.date));
  const tasks = evidence.filter((record) => record.provider === "clickup" && record.kind !== "proposal");
  const owners = [...new Set(tasks.flatMap((record) => record.owner ?? []))];
  const dates = [...new Set(tasks.flatMap((record) => record.due ?? []))];
  const lastApproval = evidence.find((record) => record.kind === "approval");
  const lastProposal = evidence.find((record) => record.kind === "proposal");
  const complete = evidence.length > 0 && evidence.length === new Set(item.references.map((reference) => reference.id)).size;
  const status = dates.length > 1 ? "conflict" : complete && lastApproval && (!lastProposal || lastApproval.date >= lastProposal.date) ? "confirmed" : "pending";
  return {
    id: item.id,
    projectId,
    title: item.title,
    summary: complete ? item.summary : "As evidências disponíveis ainda são insuficientes para confirmar esta decisão.",
    owner: owners.length === 1 ? owners[0]! : null,
    due: dates.length === 1 ? dates[0]! : null,
    status,
    updated: evidence[0]?.date ?? new Date().toISOString(),
    nextStep: status === "conflict" ? "Confirme qual prazo deve ser usado." : !complete ? "Confira as evidências disponíveis." : status === "pending" && lastProposal && lastApproval ? "Revise a proposta posterior à aprovação." : item.nextStep,
    evidence,
  };
}

export async function loadWorkspace(env: Readonly<Record<string, string | undefined>> = process.env, request: typeof fetch = fetch): Promise<WorkspaceData> {
  const sources = readConnectorConfig(env["DECISIONHARBOR_SOURCES_JSON"]);
  const file = env["DECISIONHARBOR_CASES_FILE"];
  const cases = file ? casesSchema.parse(JSON.parse(await readFile(file, "utf8"))) : [];
  const outcomes = await Promise.allSettled(sources.map(async (source) => {
    const token = env[source.credentialEnv];
    if (!token) throw new Error("credential_missing");
    return readSource(source, token, request);
  }));
  const records = new Map(outcomes.flatMap((outcome) => outcome.status === "fulfilled" ? outcome.value.map((record) => [record.id, record] as const) : []));
  const projects = new Map<string, Project>();
  for (const name of [...sources.map((source) => source.project), ...cases.map((item) => item.project)]) {
    const id = projectKey(name);
    if (!projects.has(id)) projects.set(id, { id, name, description: "Registros e decisões das fontes selecionadas.", color: colors[projects.size % colors.length]! });
  }
  return {
    projects: [...projects.values()],
    decisions: cases.map((item) => summarizeCase(item, records)),
    records: [...records.values()].sort((a, b) => b.date.localeCompare(a.date)),
    connections: (["slack", "clickup", "gmail", "outlook", "drive", "github"] as const).map((provider) => {
      const matching = sources.flatMap((source, index) => source.provider === provider ? [{ source, state: outcomes[index]?.status }] : []);
      const active = matching.some((item) => item.state === "fulfilled");
      return {
        provider,
        label: PROVIDERS[provider].label,
        scope: matching.map((item) => item.source.scope).join(" · ") || "Sem fonte configurada",
        state: active ? "active" : matching.length ? "error" : "disabled",
        lastSync: active ? new Date().toISOString() : null,
        detail: active && matching.some((item) => item.state === "rejected") ? "Algumas fontes não responderam" : active ? "Consulta de leitura sob demanda" : matching.length ? "Confira a credencial e o escopo" : "Conector de leitura",
      };
    }),
  };
}
