import { mkdtemp, rm, rmdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { localMode, validLocalAuthorization } from "../src/lib/access";
import { loadWorkspace } from "../src/lib/local-workspace";
import { readConnectorConfig } from "../src/lib/source-connectors";

const approved = "slack:C012345:1796169600.000100";
const task = "clickup:123456:task01";
const proposal = "slack:C012345:1796259600.000100";

describe("local workspace", () => {
  it("requires explicit mode and a sufficiently strong operator password", () => {
    expect(localMode({})).toBe(false);
    expect(localMode({ DECISIONHARBOR_MODE: "local" })).toBe(true);
    const password = "synthetic-test-password";
    const auth = "Basic " + Buffer.from("operator:" + password).toString("base64");
    expect(validLocalAuthorization(auth, password)).toBe(true);
    expect(validLocalAuthorization(auth, "another-synthetic-password")).toBe(false);
    expect(validLocalAuthorization(auth, undefined)).toBe(false);
    expect(validLocalAuthorization(null, password)).toBe(false);
  });

  it("requires provider-specific IDs and dedicated credential variables", () => {
    const config = { provider: "slack", id: "D012345", scope: "Testing", project: "Migration", credentialEnv: "DECISIONHARBOR_SOURCE_SLACK" };
    expect(() => readConnectorConfig(JSON.stringify([config]))).toThrow();
    expect(() => readConnectorConfig(JSON.stringify([{ ...config, id: "C012345", credentialEnv: "PATH" }]))).toThrow();
  });

  it("combines Slack and ClickUp, keeps newer proposals pending, and suppresses a summary if source access is lost", async () => {
    const temp = await mkdtemp(path.join(os.tmpdir(), "decisionharbor-"));
    const cases = path.join(temp, "cases.json");
    await writeFile(cases, JSON.stringify([{
      id: "migration",
      title: "Network migration",
      project: "Migration",
      summary: "Team voted on Friday.",
      nextStep: "Confirm the window.",
      references: [{ id: approved, kind: "approval" }, { id: proposal, kind: "proposal" }, { id: task, kind: "record" }],
    }]));
    const env = {
      DECISIONHARBOR_CASES_FILE: cases,
      DECISIONHARBOR_SOURCE_SLACK: "synthetic-slack",
      DECISIONHARBOR_SOURCE_CLICKUP: "pk_test",
      DECISIONHARBOR_SOURCES_JSON: JSON.stringify([
        { provider: "slack", id: "C012345", scope: "#test", project: "Migration", credentialEnv: "DECISIONHARBOR_SOURCE_SLACK" },
        { provider: "clickup", id: "123456", scope: "TI", project: "Migration", credentialEnv: "DECISIONHARBOR_SOURCE_CLICKUP" },
      ]),
    };
    let slackDenied = false;
    const request = vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.hostname === "slack.com") {
        expect(url.searchParams.get("channel")).toBe("C012345");
        expect(init).toMatchObject({ headers: { Authorization: "Bearer synthetic-slack" }, redirect: "error", cache: "no-store" });
        return Response.json(slackDenied ? { ok: false } : { ok: true, messages: [
          { type: "message", ts: "1796259600.000100", text: "Podemos fazer na segunda?" },
          { type: "message", ts: "1796169600.000100", text: "Migração aprovada." },
        ] });
      }
      expect(url.hostname).toBe("api.clickup.com");
      return Response.json({ tasks: [{ id: "task01", name: "Migrar rede", date_updated: "1796169600000", due_date: "1796169600000", assignees: [{ username: "Ana" }] }] });
    });
    try {
      const data = await loadWorkspace(env, request);
      expect(data.decisions[0]).toMatchObject({ status: "pending", owner: "Ana", summary: "Team voted on Friday." });
      expect(data.decisions[0]?.evidence.map((entry) => entry.id)).toEqual([proposal, approved, task]);
      slackDenied = true;
      const limited = await loadWorkspace(env, request);
      expect(limited.decisions[0]?.evidence.map((entry) => entry.id)).toEqual([task]);
      expect(limited.decisions[0]?.summary).not.toContain("Team voted");
    } finally {
      await rm(cases, { force: true });
      await rmdir(temp);
    }
  });
});
