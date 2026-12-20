// @req RF7 RF8 RNF2
import { renderJson, renderSarif } from "../src/report/formats";
import type { LinkResult } from "../src/types";

const sample: LinkResult = {
  requirements: [
    {
      requirement: { id: "RF1", kind: "RF", text: "RF1 — Criar tarefa", specPath: "specs/001/spec.md", planned: false },
      codeFiles: ["src/tasks.ts"],
      testFiles: ["tests/tasks.test.ts"],
      status: "testado",
    },
    {
      requirement: { id: "RF2", kind: "RF", text: "RF2 — Excluir tarefa", specPath: "specs/001/spec.md", planned: false },
      codeFiles: [],
      testFiles: [],
      status: "ausente",
    },
  ],
  orphanFiles: ["src/legacy.ts"],
  staleTasks: [{ id: "T004", text: "T004 Excluir tarefa — RF2", done: true, refs: ["RF2"] }],
};

describe("report formats (JSON & SARIF)", () => {
  it("renderJson serializa resumo, requisitos, órfãos e tarefas inconsistentes", () => {
    const data = JSON.parse(renderJson(sample));
    expect(data.summary.coverage).toBe(50);
    expect(data.summary.tested).toBe(50);
    expect(data.requirements).toHaveLength(2);
    expect(data.requirements[0].text).toBe("Criar tarefa");
    expect(data.orphanFiles).toEqual(["src/legacy.ts"]);
    expect(data.staleTasks[0].id).toBe("T004");
  });

  it("renderSarif gera SARIF 2.1.0 válido com erros para ausentes e warnings para órfãos/tarefas", () => {
    const sarif = JSON.parse(renderSarif(sample));
    expect(sarif.version).toBe("2.1.0");
    expect(sarif.runs[0].tool.driver.name).toBe("SpecGuard");
    const results = sarif.runs[0].results;
    expect(results).toHaveLength(3);
    expect(results.find((r: { ruleId: string }) => r.ruleId === "specguard/missing-requirement").level).toBe("error");
    expect(results.find((r: { ruleId: string }) => r.ruleId === "specguard/orphan-code").level).toBe("warning");
    expect(results.find((r: { ruleId: string }) => r.ruleId === "specguard/stale-task").level).toBe("warning");
  });
});
