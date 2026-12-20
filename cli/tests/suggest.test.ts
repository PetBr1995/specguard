// @req US2 RF4 RF6 RNF2
import { resolve } from "node:path";
import { suggest } from "../src/check";
import { renderSuggestions, suggestLinks, tokenize } from "../src/link/suggest";
import type { Requirement, SourceFile } from "../src/types";

const DEMO = resolve(__dirname, "../../examples/demo-repo");

describe("suggestLinks", () => {
  it("normaliza acentos, camelCase e remove stopwords", () => {
    const tokens = tokenize("Exportar tarefas em CSV — exportTasksCsv");
    expect(tokens.has("exportar")).toBe(true);
    expect(tokens.has("tarefas")).toBe(true);
    expect(tokens.has("csv")).toBe(true);
    expect(tokens.has("tasks")).toBe(true);
    expect(tokens.has("export")).toBe(false);
    expect(tokens.has("para")).toBe(false);
  });

  it("sugere comentário // @req para TS e # @req para Python apenas em arquivos sem vínculo", () => {
    const reqs: Requirement[] = [
      { id: "RF1", kind: "RF", text: "RF1 — Autenticar usuário com JWT", specPath: "specs/spec.md", planned: false },
      { id: "RF2", kind: "RF", text: "RF2 — Exportar relatório financeiro CSV", specPath: "specs/spec.md", planned: false },
      { id: "RF9", kind: "RF", text: "RF9 (fase 2) — Busca vetorial", specPath: "specs/spec.md", planned: true },
    ];
    const files: SourceFile[] = [
      { path: "src/auth.ts", isTest: false, content: "// @req RF1\nexport function autenticarJwt() {}" },
      { path: "src/export_csv.py", isTest: false, content: "def exportar_relatorio_financeiro_csv(): pass" },
      { path: "src/jwt_helper.ts", isTest: false, content: "export function autenticarUsuarioJwt() {}" },
    ];

    const suggestions = suggestLinks(reqs, files, 0.2);
    expect(suggestions).toHaveLength(2);
    const py = suggestions.find((s) => s.file === "src/export_csv.py")!;
    expect(py.requirementId).toBe("RF2");
    expect(py.comment).toBe("# @req RF2");
    const ts = suggestions.find((s) => s.file === "src/jwt_helper.ts")!;
    expect(ts.requirementId).toBe("RF1");
    expect(ts.comment).toBe("// @req RF1");

    const md = renderSuggestions(suggestions);
    expect(md).toContain("`# @req RF2`");
    expect(md).toContain("`// @req RF1`");
  });

  it("retorna mensagem limpa quando não há sugestões", () => {
    expect(renderSuggestions([])).toContain("Nenhuma sugestão");
  });

  it("executa suggest() no demo-repo e retorna exitCode 2 quando não há spec", () => {
    const ok = suggest(DEMO);
    expect(ok.exitCode).toBe(0);
    const missing = suggest(resolve(__dirname, ".."));
    expect(missing.exitCode).toBe(2);
  });
});
