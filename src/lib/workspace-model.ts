export type Provider = "slack" | "clickup" | "gmail" | "outlook" | "drive" | "github" | "telegram" | "whatsapp";
export type Status = "confirmed" | "pending" | "conflict";
export interface Evidence { id: string; provider: Provider; title: string; date: string; excerpt: string; url?: string; kind: "approval" | "proposal" | "record" }
export interface Decision { id: string; projectId: string; title: string; summary: string; owner: string | null; due: string | null; status: Status; updated: string; nextStep: string; evidence: Evidence[]; href?: string }
export interface Project { id: string; name: string; description: string; color: string }
export interface Connection { provider: Provider; label: string; scope: string; state: "active" | "disabled" | "error"; lastSync: string | null; detail: string }
export interface SourceRecord extends Evidence { projectId: string }
export interface ReviewItem { id: string; title: string; detail: string; href: string; urgency: string }
export interface WorkspaceData { projects: Project[]; decisions: Decision[]; connections: Connection[]; records?: SourceRecord[]; queue?: ReviewItem[] }

export const PROVIDERS: Record<Provider, { label: string; mark: string; color: string }> = {
  slack: { label: "Slack", mark: "S", color: "#783d80" },
  clickup: { label: "ClickUp", mark: "C", color: "#673bf2" },
  gmail: { label: "Gmail", mark: "G", color: "#ad3d38" },
  outlook: { label: "Outlook", mark: "O", color: "#1269b2" },
  drive: { label: "Google Drive", mark: "D", color: "#25835c" },
  github: { label: "GitHub", mark: "G", color: "#252a37" },
  telegram: { label: "Telegram", mark: "T", color: "#1a729f" },
  whatsapp: { label: "WhatsApp", mark: "W", color: "#117453" },
};

export const STATUS: Record<Status, string> = { confirmed: "Confirmada", pending: "A confirmar", conflict: "Em conflito" };
export const EVIDENCE_KIND: Record<Evidence["kind"], string> = { approval: "Aprovação", proposal: "Proposta", record: "Registro" };
export function shortDate(value: string): string {
  const date = new Date(value.length === 10 ? value + "T12:00:00-03:00" : value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "America/Sao_Paulo" }).format(date) : "Data indisponível";
}

export function safeSourceUrl(value?: string): string | undefined {
  try {
    const url = new URL(value ?? "");
    const allowed = ["slack.com", "clickup.com", "google.com", "office.com", "outlook.com", "outlook.office365.com", "github.com", "t.me", "whatsapp.com"];
    if (url.protocol === "https:" && !url.username && !url.password && allowed.some((host) => url.hostname === host || url.hostname.endsWith("." + host))) return url.href;
  } catch { return undefined; }
}

const terms = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
const COMMON = new Set(["qual", "quais", "quem", "quando", "estao", "esta", "estava", "para", "dos", "das", "que", "com", "como", "foi", "podemos", "sobre", "decisao", "pendencias", "mudou", "decisionharbor", "ficou", "pela", "pelo", "responsavel", "responsaveis"]);

export function matchSources(question: string, records: SourceRecord[], projectId?: string): SourceRecord[] {
  const query = terms(question).filter((term) => !COMMON.has(term));
  const scoped = projectId ? records.filter((record) => record.projectId === projectId) : records;
  if (!query.length) return projectId ? scoped.slice(0, 4) : [];
  return scoped.filter((record) => {
    const index = new Set(terms(record.title + " " + record.excerpt));
    return query.some((term) => index.has(term));
  }).slice(0, 4);
}

/** Evidence cards are already filtered before reaching the client. */
export function matchDecisions(question: string, decisions: Decision[], projectId?: string, limit = 3): Decision[] {
  const scope = projectId ? decisions.filter((item) => item.projectId === projectId) : decisions;
  const query = [...new Set(terms(question).filter((term) => !COMMON.has(term)))];
  if (!query.length) return projectId ? scope.slice(0, limit) : [];
  return scope.map((item) => {
    const headline = new Set(terms(item.title + " " + (item.owner ?? "")));
    const body = new Set(terms(item.summary + " " + item.evidence.map((e) => e.title + " " + e.excerpt).join(" ")));
    const score = query.reduce((sum, term) => sum + (headline.has(term) ? 3 : body.has(term) ? 1 : 0), 0);
    return { item, score };
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).slice(0, limit).map(({ item }) => item);
}
