// @req US1 RF3 RF8 RNF2
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { check } from "../src/check";

const demo = join(__dirname, "..", "..", "examples", "demo-repo");

describe("check (integração com examples/demo-repo)", () => {
  const { report, exitCode } = check(demo);

  it("gera relatório com todos os status", () => {
    expect(report).toContain("✅ testado");
    expect(report).toContain("🟡 implementado");
    expect(report).toContain("❌ ausente");
    expect(report).toContain("🗓️ planejado");
  });
  it("aponta código fora da spec e tarefa inconsistente", () => {
    expect(report).toContain("src/legacy.ts");
    expect(report).toContain("**T004**");
  });
  it("falha o CI porque há requisito ausente", () => {
    expect(exitCode).toBe(1);
  });
  it("retorna 2 quando não há specs", () => {
    expect(check(mkdtempSync(join(tmpdir(), "sg-"))).exitCode).toBe(2);
  });
});

describe("check com --ignore", () => {
  it("ignora pastas informadas", () => {
    const { report } = check(demo, ["src"]);
    expect(report).not.toContain("src/legacy.ts");
  });
});

describe("check com arquivos de vínculo (YAML/Go)", () => {
  const TAG = "@" + "req";
  const make = (files: Record<string, string>) => {
    const dir = mkdtempSync(join(tmpdir(), "sg-link-"));
    for (const [rel, content] of Object.entries(files)) {
      const full = join(dir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content);
    }
    return dir;
  };
  const spec = "# Spec\n- **RF1** — Faz A.\n- **RF2** — Faz B.\n";

  it("vincula requisito por @req em YAML e Go, e ignora YAML sem marcação", () => {
    const dir = make({
      "specs/001/spec.md": spec,
      "action.yml": `# ${TAG} RF1\nname: x\n`,
      "docker-compose.yml": "services: {}\n",
      "main.go": `// ${TAG} RF2\npackage main\n`,
      "main_test.go": `// ${TAG} RF2\npackage main\n`,
    });
    const { report } = check(dir);
    expect(report).toContain("RF1");
    expect(report).toMatch(/RF1[^\n]*implementado/);
    expect(report).toMatch(/RF2[^\n]*testado/);
    expect(report).not.toContain("docker-compose.yml");
  });
});
