// @req RF3 RF8 RNF2 RNF3
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check } from "../src/check";
import { CONFIG_FILENAME, initConfig, loadConfig } from "../src/config";

describe("config (.specguardrc.json)", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "specguard-cfg-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("retorna objeto vazio quando .specguardrc.json não existe", () => {
    expect(loadConfig(dir)).toEqual({});
  });

  it("cria configuração padrão com initConfig e não sobrescreve sem force", () => {
    const first = initConfig(dir);
    expect(first.created).toBe(true);
    expect(loadConfig(dir)).toEqual({
      specs: ["specs"],
      tasks: ["specs"],
      ignore: ["examples"],
      format: "markdown",
    });

    const second = initConfig(dir);
    expect(second.created).toBe(false);

    const forced = initConfig(dir, true);
    expect(forced.created).toBe(true);
    expect(JSON.parse(readFileSync(join(dir, CONFIG_FILENAME), "utf8")).format).toBe("markdown");
  });

  it("suporta arquivo de spec customizado (ex.: PRD.md) via .specguardrc.json", () => {
    writeFileSync(join(dir, "PRD.md"), "- **RF1** — Criar usuário com email válido\n");
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src", "user.ts"), "// @req RF1\nexport const ok = true;\n");
    writeFileSync(
      join(dir, CONFIG_FILENAME),
      JSON.stringify({ specs: ["PRD.md"], format: "json", ignore: ["tmp"] }),
    );

    const { report, exitCode } = check(dir);
    expect(exitCode).toBe(0);
    const parsed = JSON.parse(report);
    expect(parsed.summary.coverage).toBe(100);
    expect(parsed.requirements[0].id).toBe("RF1");
    expect(parsed.requirements[0].status).toBe("implementado");
  });
});
