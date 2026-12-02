import { expect, it } from "vitest";
import { WORKSPACE_DEMO } from "../src/lib/workspace-demo";
import { matchDecisions, safeSourceUrl } from "../src/lib/workspace-model";

it("finds decision evidence inside the active project and leaves other projects out", () => {
  expect(matchDecisions("Quem ficou responsável pela migração?", WORKSPACE_DEMO.decisions, "rede").map((item) => item.id)).toEqual(["janela"]);
  expect(matchDecisions("Quem ficou responsável pela migração?", WORKSPACE_DEMO.decisions, "entrada")).toEqual([]);
  expect(matchDecisions("Orçamento do laboratório", WORKSPACE_DEMO.decisions)).toEqual([]);
});

it("opens known provider links and rejects unsafe destinations", () => {
  expect(safeSourceUrl("https://app.slack.com/archives/C123")).toBe("https://app.slack.com/archives/C123");
  expect(safeSourceUrl("javascript:alert(1)")).toBeUndefined();
  expect(safeSourceUrl("https://slack.com.example.test")).toBeUndefined();
  expect(safeSourceUrl("https://user:secret@app.slack.com/")).toBeUndefined();
});
