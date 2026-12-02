"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { EVIDENCE_KIND, PROVIDERS, STATUS, matchDecisions, matchSources, safeSourceUrl, shortDate, type Decision, type Evidence, type Provider, type SourceRecord, type Status, type WorkspaceData } from "@/lib/workspace-model";
import styles from "./workspace.module.css";

const SECTIONS = { today: "Hoje", projects: "Projetos", ask: "Perguntar", connections: "Conexões" } as const;
type Tab = keyof typeof SECTIONS;
type Filters = { status: "all" | Status; owner: string; due: string };
const INITIAL: Filters = { status: "all", owner: "", due: "" };

function Glyph({ name }: { name: "today" | "projects" | "ask" | "connections" | "search" | "arrow" | "close" }) {
  return <span aria-hidden="true" className={styles.glyph}>{({ today: "◫", projects: "▤", ask: "✦", connections: "⊞", search: "⌕", arrow: "↗", close: "×" })[name]}</span>;
}

function ProviderMark({ provider }: { provider: Provider }) {
  return <span className={styles.provider} style={{ color: PROVIDERS[provider].color }} aria-label={PROVIDERS[provider].label}>{PROVIDERS[provider].mark}</span>;
}

function StatusPill({ status }: { status: Status }) {
  return <span className={styles.pill} data-status={status}>{STATUS[status]}</span>;
}

function Surface({ title, children }: { title: string; children: ReactNode }) {
  return <section className={styles.surface}><h2>{title}</h2>{children}</section>;
}

function DecisionCard({ item, project, onOpen }: { item: Decision; project?: string; onOpen: () => void }) {
  return <article className={styles.card}>
    <div className={styles.cardTop}><span>{project ?? "Decisão registrada"}</span><StatusPill status={item.status} /></div>
    <h3><button className={styles.cardTitle} onClick={onOpen}>{item.title}</button></h3>
    <p>{item.summary}</p>
    <div className={styles.meta}><span>{item.owner ?? "Responsável a definir"}</span>{item.due && <span>Prazo {shortDate(item.due)}</span>}<span>Atualizada em {shortDate(item.updated)}</span></div>
    <div className={styles.cardFoot}><span className={styles.marks}>{[...new Set(item.evidence.map((e) => e.provider))].map((provider) => <ProviderMark provider={provider} key={provider} />)}</span><button onClick={onOpen}>{item.evidence.length ? `Ver ${item.evidence.length === 1 ? "1 fonte" : item.evidence.length + " fontes"}` : "Ver detalhe"} <Glyph name="arrow" /></button></div>
  </article>;
}

function EvidenceRow({ evidence, children }: { evidence: Evidence; children?: ReactNode }) {
  const url = safeSourceUrl(evidence.url);
  return <li className={styles.evidenceRow}>
    <ProviderMark provider={evidence.provider} />
    <div><span className={styles.eyebrow}>{PROVIDERS[evidence.provider].label} · {shortDate(evidence.date)} · {EVIDENCE_KIND[evidence.kind]}</span><h3>{evidence.title}</h3><p>{evidence.excerpt}</p>{url && <a href={url} target="_blank" rel="noreferrer">Abrir original <Glyph name="arrow" /></a>}{children}</div>
  </li>;
}

export function WorkspaceBoard({ data, demo = false, warning }: { data: WorkspaceData; demo?: boolean; warning?: string }) {
  const [tab, setTab] = useState<Tab>("today");
  const [projectId, setProjectId] = useState("");
  const [selected, setSelected] = useState<Decision | null>(null);
  const [filters, setFilters] = useState<Filters>(INITIAL);
  const [globalQuery, setGlobalQuery] = useState("");
  const [message, setMessage] = useState("");
  const [answer, setAnswer] = useState<{ q: string; decisions: Decision[]; records: SourceRecord[] } | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [saved, setSaved] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const storageKey = demo ? "decisionharbor-demo-filters" : "decisionharbor-workspace-filters";

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<Filters>;
        if (typeof saved.owner === "string" && typeof saved.due === "string" && saved.status && ["all", "confirmed", "pending", "conflict"].includes(saved.status)) setFilters({ owner: saved.owner, due: saved.due, status: saved.status });
      }
    } catch { /* Preferences are optional. */ }
  }, [storageKey]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape" && selected) {
        setSelected(null);
        previousFocus.current?.focus();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [selected]);
  useEffect(() => {
    if (!selected) return;
    const mobile = window.matchMedia("(max-width: 700px)").matches;
    if (mobile) detailHeading.current?.scrollIntoView({ block: "start" });
    detailHeading.current?.focus({ preventScroll: true });
  }, [selected]);

  const navigate = (next: Tab) => { setTab(next); setSelected(null); };
  const open = (item: Decision) => { previousFocus.current = document.activeElement as HTMLElement; setSelected(item); setDraft(null); setFeedback(""); };
  const close = () => { setSelected(null); previousFocus.current?.focus(); };
  const project = data.projects.find((item) => item.id === projectId);
  const all = data.decisions;
  const searchResults = globalQuery.trim() ? new Set(matchDecisions(globalQuery, all, undefined, all.length).map((item) => item.id)) : null;
  const visible = all.filter((item) => (!project || tab !== "projects" || item.projectId === project.id) && (!searchResults || searchResults.has(item.id)) && (filters.status === "all" || item.status === filters.status) && (!filters.owner || item.owner === filters.owner) && (!filters.due || item.due && item.due.slice(0, 10) <= filters.due)).sort((a, b) => {
    const priority = { conflict: 0, pending: 1, confirmed: 2 };
    return (tab === "today" ? priority[a.status] - priority[b.status] : 0) || b.updated.localeCompare(a.updated);
  });
  const conflict = all.filter((item) => item.status === "conflict").length;
  const pending = all.filter((item) => item.status === "pending").length;
  const active = data.connections.filter((item) => item.state === "active").length;
  const name = (item: Decision) => data.projects.find((p) => p.id === item.projectId)?.name;
  const ask = (q: string) => { const trimmed = q.trim(); if (!trimmed) return; setMessage(trimmed); setAnswer({ q: trimmed, decisions: matchDecisions(trimmed, all, projectId || undefined), records: matchSources(trimmed, data.records ?? [], projectId || undefined) }); };
  const submit = (event: FormEvent) => { event.preventDefault(); ask(message); };
  const firstProject = data.projects[0];

  return <div className={styles.app}>
    <header className={styles.header}>
      <button className={styles.logo} onClick={() => navigate("today")} aria-label="DecisionHarbor, painel Hoje"><span>✦</span> DecisionHarbor</button>
      <nav aria-label="Área de trabalho">{(Object.keys(SECTIONS) as Tab[]).map((key) => <button key={key} onClick={() => navigate(key)} aria-current={tab === key ? "page" : undefined}><Glyph name={key} />{SECTIONS[key]}</button>)}</nav>
      <form className={styles.search} onSubmit={(event) => { event.preventDefault(); setProjectId(""); navigate("today"); }}>
        <Glyph name="search" /><input aria-label="Buscar decisões" placeholder="Buscar decisões" ref={searchRef} value={globalQuery} onChange={(event) => setGlobalQuery(event.target.value)} /><kbd>Ctrl K</kbd>
      </form>
      {!demo && <Link className={styles.back} href="/demo">Demonstração</Link>}
    </header>
    <div className={styles.main}>
      {demo && <div className={styles.demo}><span /><strong>Demonstração</strong> · Dados fictícios</div>}
      {warning && <p role="status" className={styles.warning}>{warning}</p>}
      <div className={styles.content} data-detail={!!selected}>
        <div className={styles.primary}>
          {tab === "today" && <>
            <div className={styles.hero}><div><p className={styles.eyebrow}>Área de trabalho</p><h1>Hoje</h1><p>Acompanhe decisões, mudanças e o que precisa de atenção.</p></div><button className={styles.cta} onClick={() => navigate("ask")}><Glyph name="ask" /> Fazer uma pergunta</button></div>
            <div className={styles.stats}>
              <button onClick={() => setFilters({ ...INITIAL, status: "conflict" })}><span className={styles.statIcon} data-tone="conflict">↔</span><span>Em conflito<strong>{conflict}</strong></span></button>
              <button onClick={() => setFilters({ ...INITIAL, status: "pending" })}><span className={styles.statIcon} data-tone="pending">◷</span><span>A confirmar<strong>{pending}</strong></span></button>
              <button onClick={() => navigate("connections")}><span className={styles.statIcon} data-tone="active">⊞</span><span>Conexões ativas<strong>{active}</strong></span></button>
            </div>
          </>}
          {tab === "projects" && <>
            <div className={styles.hero}><div><p className={styles.eyebrow}>Área de trabalho</p><h1>{project?.name ?? "Projetos"}</h1><p>{project?.description ?? "Consulte as decisões e mudanças de cada projeto."}</p></div>{project && <button className={styles.cta} onClick={() => navigate("ask")}><Glyph name="ask" /> Perguntar sobre o projeto</button>}</div>
            <div className={styles.projectBar}><button aria-pressed={!projectId} onClick={() => setProjectId("")}>Todos</button>{data.projects.map((item) => <button aria-pressed={projectId === item.id} key={item.id} onClick={() => setProjectId(item.id)}><span style={{ background: item.color }} />{item.name}</button>)}</div>
          </>}
          {(tab === "today" || tab === "projects") && <Surface title={globalQuery ? "Resultados da busca" : project && tab === "projects" ? "Linha do tempo" : "Decisões e pendências"}>
            <div className={styles.filters}>
              <label>Estado<select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value as Filters["status"] })}><option value="all">Todos</option>{Object.entries(STATUS).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
              <label>Responsável<select value={filters.owner} onChange={(e) => setFilters({ ...filters, owner: e.target.value })}><option value="">Todos</option>{[...new Set(all.flatMap((item) => item.owner ?? []))].sort().map((owner) => <option key={owner}>{owner}</option>)}</select></label>
              <label>Prazo até<input type="date" value={filters.due} onChange={(e) => setFilters({ ...filters, due: e.target.value })} /></label>
              <button onClick={() => { try { localStorage.setItem(storageKey, JSON.stringify(filters)); setSaved(true); } catch { setSaved(false); } }}>{saved ? "Salvos" : "Salvar filtros"}</button>
              {(filters.status !== "all" || filters.owner || filters.due || globalQuery) && <button onClick={() => { setFilters(INITIAL); setGlobalQuery(""); setSaved(false); }}>Limpar</button>}
            </div>
            {visible.length ? <div className={styles.cardGrid}>{visible.map((item) => <DecisionCard key={item.id} item={item} project={name(item)} onOpen={() => open(item)} />)}</div>
              : <div className={styles.empty}><strong>Nenhuma decisão encontrada</strong><p>{all.length ? "Tente outro termo ou limpe os filtros." : "Quando houver decisões registradas, elas aparecerão aqui."}</p>{!demo && <Link href="/demo">Experimentar com dados fictícios</Link>}</div>}
          </Surface>}
          {tab === "today" && !!data.queue?.length && <Surface title="Aguardando revisão"><ul className={styles.records}>{data.queue.map((item) => <li key={`${item.href}:${item.id}`}><Link href={item.href}>{item.title} <Glyph name="arrow" /></Link><p>{item.detail}</p></li>)}</ul></Surface>}
          {tab === "projects" && project && !!data.records?.some((item) => item.projectId === project.id) && <Surface title="Registros conectados"><ul className={styles.records}>{data.records.filter((item) => item.projectId === project.id).slice(0, 20).map((item) => <EvidenceRow key={item.id} evidence={item}>{!demo && <small className={styles.recordId}>ID do registro · <code>{item.id}</code></small>}</EvidenceRow>)}</ul></Surface>}
          {tab === "ask" && <>
            <div className={styles.hero}><div><p className={styles.eyebrow}>{project?.name ?? "Área de trabalho"}</p><h1>Perguntar</h1><p>Encontre decisões registradas e confira as evidências.</p></div></div>
            <Surface title="Consultar decisões">
              <form className={styles.ask} onSubmit={submit}>
                <label>Projeto<select value={projectId} onChange={(e) => { setProjectId(e.target.value); setAnswer(null); }}><option value="">Todos os projetos</option>{data.projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label>Sua pergunta<input required value={message} maxLength={300} onChange={(e) => setMessage(e.target.value)} placeholder="Quem ficou responsável?" /></label>
                <button className={styles.cta} type="submit">Consultar <Glyph name="arrow" /></button>
              </form>
              {!answer && firstProject && <button className={styles.example} onClick={() => ask(`O que foi registrado sobre ${project?.name ?? firstProject.name}?`)}>O que foi registrado sobre {project?.name ?? firstProject.name}?</button>}
              {answer && <div className={styles.answer} aria-live="polite"><h3>{answer.q}</h3>{answer.decisions.length ? <div className={styles.cardGrid}>{answer.decisions.map((item) => <DecisionCard key={item.id} item={item} project={name(item)} onOpen={() => open(item)} />)}</div> : <p>{answer.records.length ? "Encontrei registros relacionados. A decisão ainda não está confirmada na memória." : "Encontrei evidência insuficiente para esta pergunta. Tente usar o nome do projeto ou da decisão."}</p>}{answer.records.length > 0 && <ul className={styles.records}>{answer.records.map((item) => <EvidenceRow key={item.id} evidence={item} />)}</ul>}</div>}
            </Surface>
          </>}
          {tab === "connections" && <>
            <div className={styles.hero}><div><p className={styles.eyebrow}>Área de trabalho</p><h1>Conexões</h1><p>Confira as fontes disponíveis, o escopo e a última atualização.</p></div></div>
            <Surface title="Fontes e canais">
              <div className={styles.connections}>{data.connections.map((item) => <article key={item.provider}><ProviderMark provider={item.provider} /><div><h3>{item.label}</h3><p>{item.scope}</p><small>{item.detail}</small>{item.lastSync && <small>Última atualização · {shortDate(item.lastSync)}</small>}</div><span className={styles.pill} data-status={item.state === "active" ? "confirmed" : item.state === "error" ? "conflict" : undefined}>{item.state === "active" ? "Ativa" : item.state === "error" ? "Indisponível" : "Desconectada"}</span></article>)}</div>
            </Surface>
          </>}
        </div>
        {selected && <aside className={styles.detail} aria-label={`Detalhe de ${selected.title}`}>
          <div className={styles.detailTop}><StatusPill status={selected.status} /><button aria-label="Fechar detalhe" onClick={close}><Glyph name="close" /></button></div>
          <h2 ref={detailHeading} tabIndex={-1}>{selected.title}</h2><p>{selected.summary}</p>
          <dl><div><dt>Responsável</dt><dd>{selected.owner ?? "A definir"}</dd></div><div><dt>Prazo</dt><dd>{selected.due ? shortDate(selected.due) : "Sem prazo registrado"}</dd></div></dl>
          <div className={styles.next}><strong>Próxima ação</strong><p>{selected.nextStep}</p></div>
          <h3>Fontes ({selected.evidence.length})</h3>
          {selected.evidence.length ? <ol>{selected.evidence.map((item) => <EvidenceRow key={item.id} evidence={item} />)}</ol> : <p>Sem evidência vinculada a este registro.</p>}
          {selected.href && <Link className={styles.secondaryLink} href={selected.href}>Abrir registro na memória <Glyph name="arrow" /></Link>}
          <button className={styles.cta} onClick={() => { setDraft(`${selected.title}\n\n${selected.summary}\n\nPróxima ação: ${selected.nextStep}`); setFeedback(""); }}>Preparar atualização</button>
          {draft !== null && <div className={styles.draft}><label>Rascunho<textarea value={draft} onChange={(e) => { setDraft(e.target.value); setFeedback(""); }} /></label><button onClick={async () => { try { await navigator.clipboard.writeText(draft); setFeedback("Texto copiado."); } catch { setFeedback("Selecione o rascunho e copie manualmente."); } }}>Copiar texto</button>{feedback && <p role="status">{feedback}</p>}</div>}
        </aside>}
      </div>
    </div>
  </div>;
}
