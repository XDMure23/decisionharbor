import { PROVIDERS, type WorkspaceData } from "./workspace-model";

export const WORKSPACE_DEMO: WorkspaceData = {
  projects: [
    { id: "rede", name: "Migração de rede", description: "Transição da infraestrutura para o novo ambiente.", color: "#6355e8" },
    { id: "entrada", name: "Onboarding de TI", description: "Fluxo de acesso e equipamentos para novas pessoas.", color: "#188b76" },
    { id: "inventario", name: "Inventário digital", description: "Catálogo e responsáveis por ativos de tecnologia.", color: "#aa5f24" },
  ],
  decisions: [
    { id: "janela", projectId: "rede", title: "Janela da migração", summary: "A migração foi aprovada. O ClickUp registra sexta-feira, mas o fornecedor propôs segunda-feira por e-mail. A nova data ainda precisa de confirmação.", owner: "Ana Lima", due: "2026-12-04", status: "conflict", updated: "2026-12-02", nextStep: "Confirmar a data com Ana e revisar a tarefa no ClickUp.", evidence: [
      { id: "d-mail", provider: "gmail", title: "Nova janela de manutenção", date: "2026-12-02", excerpt: "O fornecedor propôs segunda-feira às 20h. A confirmação da equipe ainda está pendente.", kind: "proposal" },
      { id: "d-task", provider: "clickup", title: "TI-204 · Migrar rede do escritório", date: "2026-12-01", excerpt: "Prazo registrado: sexta-feira. Responsável: Ana Lima.", kind: "record" },
      { id: "d-slack", provider: "slack", title: "#infra · Aprovação da migração", date: "2026-11-30", excerpt: "A equipe aprovou a execução da migração na janela registrada na tarefa.", kind: "approval" },
    ] },
    { id: "onboarding", projectId: "entrada", title: "Responsável por conceder acessos", summary: "A equipe aprovou o novo fluxo. Bruno assume a concessão e a revisão de acessos.", owner: "Bruno Reis", due: null, status: "confirmed", updated: "2026-12-01", nextStep: "Aplicar o novo fluxo no próximo onboarding.", evidence: [
      { id: "o-slack", provider: "slack", title: "#onboarding · Aprovação do fluxo", date: "2026-12-01", excerpt: "Fluxo aprovado pela equipe. Bruno concede e revisa acessos.", kind: "approval" },
    ] },
    { id: "inventario", projectId: "inventario", title: "Definir responsável pela auditoria", summary: "A tarefa de auditoria foi registrada. Ainda falta indicar uma pessoa responsável.", owner: null, due: "2026-12-08", status: "pending", updated: "2026-12-01", nextStep: "Indicar o responsável pela auditoria.", evidence: [
      { id: "i-task", provider: "clickup", title: "TI-217 · Auditoria dos ativos", date: "2026-12-01", excerpt: "Data limite: 8 de dezembro. Campo de responsável em aberto.", kind: "record" },
    ] },
  ],
  connections: [
    { provider: "slack", label: "Slack", scope: "#infra e #onboarding", state: "active", lastSync: "2026-12-02T12:40:00-03:00", detail: "Conversas e aprovações fictícias" },
    { provider: "clickup", label: "ClickUp", scope: "Lista Operações de TI", state: "active", lastSync: "2026-12-02T12:42:00-03:00", detail: "Tarefas e prazos fictícios" },
    { provider: "gmail", label: "Gmail", scope: "Marcador Projetos", state: "active", lastSync: "2026-12-02T12:45:00-03:00", detail: "E-mails fictícios" },
    ...(["outlook", "drive", "github", "telegram", "whatsapp"] as const).map((provider) => ({ provider, label: PROVIDERS[provider].label, scope: "Sem conexão", state: "disabled" as const, lastSync: null, detail: "Sem conexão nesta demonstração" })),
  ],
};
