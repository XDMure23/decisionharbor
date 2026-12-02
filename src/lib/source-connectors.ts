import { z } from "zod";

const ProviderSchema = z.enum(["slack", "clickup", "gmail", "outlook", "drive", "github"]);
type Provider = z.infer<typeof ProviderSchema>;
const sourceSchema = z.object({
  provider: ProviderSchema,
  scope: z.string().min(1).max(140),
  id: z.string().regex(/^[\w./-]{1,180}$/),
  project: z.string().trim().min(1).max(120),
  credentialEnv: z.string().regex(/^DECISIONHARBOR_SOURCE_[A-Z0-9_]+$/),
}).superRefine((source, context) => {
  const valid = source.provider === "slack" ? /^[CG][A-Z0-9]{5,}$/.test(source.id) : source.provider === "github" ? /^[\w.-]+\/[\w.-]+$/.test(source.id) && source.id.split("/").every((part) => part !== "." && part !== "..")
    : source.provider === "clickup" ? /^\d+$/.test(source.id) : /^[\w-]+$/.test(source.id);
  if (!valid) context.addIssue({ code: "custom", path: ["id"], message: "Identificador de origem inválido" });
});

type Source = z.infer<typeof sourceSchema>;
const envelope = z.array(sourceSchema).max(16);
export interface SourceRecord { id: string; provider: Provider; title: string; date: string; excerpt: string; url?: string; kind: "record"; projectId: string; owner?: string; due?: string }
type Value = Record<string, unknown>;
const obj = (v: unknown): Value => v && typeof v === "object" && !Array.isArray(v) ? v as Value : {};
const list = (v: unknown): Value[] => Array.isArray(v) ? v.map(obj) : [];
const str = (v: unknown) => typeof v === "string" ? v : "";
const timestamp = (raw: unknown): string | undefined => {
  const d = new Date(typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : typeof raw === "string" ? raw : NaN);
  return Number.isFinite(d.getTime()) ? d.toISOString() : undefined;
};

export function readConnectorConfig(raw: string | undefined): Source[] {
  return raw ? envelope.parse(JSON.parse(raw)) : [];
}

async function json(url: URL, token: string, request: typeof fetch): Promise<unknown> {
  const auth = url.hostname === "api.clickup.com" && token.startsWith("pk_") ? token : `Bearer ${token}`;
  const res = await request(url, { headers: { Authorization: auth, Accept: "application/json" }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8_000) });
  if (!res.ok) throw new Error(`source_http_${res.status}`);
  return res.json();
}

export const projectKey = (name: string) => name.normalize("NFC").trim().toLocaleLowerCase("pt-BR");

export async function readSource(source: Source, token: string, request: typeof fetch = fetch): Promise<SourceRecord[]> {
  const read = (url: string | URL) => json(new URL(url), token, request);
  const projectId = projectKey(source.project);
  const result: SourceRecord[] = [];
  const add = (id: unknown, title: unknown, date: unknown, excerpt: unknown, url?: unknown, fields?: { owner?: string; due?: string }) => {
    const idText = str(id);
    const time = timestamp(date);
    const name = str(title).trim().slice(0, 180);
    if (idText && time && name) result.push({ id: `${source.provider}:${source.id}:${idText}`, provider: source.provider, title: name, date: time, excerpt: str(excerpt).trim().slice(0, 700), ...(typeof url === "string" && url ? { url } : {}), kind: "record", projectId, ...fields });
  };
  switch (source.provider) {
    case "slack": {
      const url = new URL("https://slack.com/api/conversations.history");
      url.search = new URLSearchParams({ channel: source.id, limit: "15" }).toString();
      const data = obj(await read(url));
      if (data["ok"] !== true) throw new Error("slack_scope_unavailable");
      for (const row of list(data["messages"]).slice(0, 15)) {
        const ts = str(row["ts"]);
        if (!/^\d+\.\d+$/.test(ts) || row["type"] !== "message" || !str(row["text"]).trim()) continue;
        add(ts, `Mensagem em ${source.scope}`, String(Math.floor(Number(ts) * 1000)), row["text"],
          `https://app.slack.com/archives/${source.id}/p${ts.replace(".", "")}`);
      }
      break;
    }
    case "clickup": {
      const rows = list(obj(await read(`https://api.clickup.com/api/v2/list/${source.id}/task?include_closed=true`))["tasks"]);
      for (const task of rows.slice(0, 25)) {
        const people = list(task["assignees"]).map((p) => str(p["username"])).filter(Boolean);
        const due = timestamp(task["due_date"]);
        const details = [str(obj(task["status"])["status"]), people.length ? `Responsáveis: ${people.join(", ")}` : "", due ? `Prazo: ${due.slice(0, 10)}` : "", str(task["description"])].filter(Boolean).join("\n");
        add(task["id"], task["name"], task["date_updated"], details, task["url"], { ...(people.length ? { owner: people.join(", ") } : {}), ...(due ? { due: due.slice(0, 10) } : {}) });
      }
      break;
    }
    case "gmail": {
      const url = new URL("https://gmail.googleapis.com/gmail/v1/users/me/messages");
      url.search = new URLSearchParams({ labelIds: source.id, maxResults: "12" }).toString();
      const messages = list(obj(await read(url))["messages"]);
      for (let i = 0; i < messages.length; i += 4) {
        const batch = await Promise.all(messages.slice(i, i + 4).flatMap((message) => {
          const id = str(message["id"]);
          return /^[a-z0-9_-]+$/i.test(id) ? [read(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full&fields=id,threadId,internalDate,labelIds,snippet,payload(headers)`)] : [];
        }));
        for (const item of batch) {
          const row = obj(item);
          if (!Array.isArray(row["labelIds"]) || !row["labelIds"].includes(source.id)) continue;
          const subject = list(obj(row["payload"])["headers"]).find((h) => str(h["name"]).toLowerCase() === "subject");
          add(row["id"], subject?.["value"] ?? "E-mail sem assunto", row["internalDate"], row["snippet"], `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(str(row["threadId"]) || str(row["id"]))}`);
        }
      }
      break;
    }
    case "outlook": {
      const url = new URL(`https://graph.microsoft.com/v1.0/me/mailFolders/${source.id}/messages`);
      url.search = new URLSearchParams({ $top: "25", $select: "id,subject,bodyPreview,receivedDateTime,webLink", $orderby: "receivedDateTime desc" }).toString();
      for (const row of list(obj(await read(url))["value"]).slice(0, 25)) add(row["id"], row["subject"] || "E-mail sem assunto", row["receivedDateTime"], row["bodyPreview"], row["webLink"]);
      break;
    }
    case "drive": {
      const url = new URL("https://www.googleapis.com/drive/v3/files");
      url.search = new URLSearchParams({ q: `'${source.id}' in parents and trashed=false`, pageSize: "25", orderBy: "modifiedTime desc", fields: "files(id,name,modifiedTime,description,webViewLink)", supportsAllDrives: "true", includeItemsFromAllDrives: "true" }).toString();
      for (const file of list(obj(await read(url))["files"]).slice(0, 25)) add(file["id"], file["name"], file["modifiedTime"], file["description"], file["webViewLink"]);
      break;
    }
    case "github": {
      const repository = source.id.split("/").map(encodeURIComponent).join("/");
      for (const issue of list(await read(`https://api.github.com/repos/${repository}/issues?state=all&sort=updated&per_page=25`)).slice(0, 25)) {
        const number = issue["number"];
        if (typeof number === "number") add(String(number), `#${number} ${str(issue["title"])}`, issue["updated_at"], issue["body"], issue["html_url"]);
      }
      break;
    }
  }
  return result;
}
