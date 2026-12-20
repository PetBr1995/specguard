#!/usr/bin/env node
// @req US1 US5 RF8 RF11 RNF1
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { check, suggest } from "./check";
import { initConfig } from "./config";
import { renderSuggestions } from "./link/suggest";
import { startMcpServer } from "./mcp/server";
import type { ReportFormat } from "./types";

const USAGE = [
  "Uso:",
  "  specguard check <caminho-do-repo> [--out relatorio.md] [--ignore pasta1,pasta2] [--format markdown|json|sarif]",
  "  specguard suggest <caminho-do-repo> [--ignore pasta1,pasta2] [--min-score 0.15]",
  "  specguard init [caminho-do-repo] [--force]",
  "  specguard mcp [caminho-do-repo]",
].join("\n");

function parseFlag(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : undefined;
}

function parseIgnore(args: string[]): string[] {
  const raw = parseFlag(args, "--ignore");
  return raw ? raw.split(",").map((s) => s.trim()).filter(Boolean) : [];
}

function main(argv: string[]): number {
  const [command, target, ...rest] = argv;

  if (command === "init") {
    const repo = target && !target.startsWith("--") ? resolve(target) : process.cwd();
    const force = argv.includes("--force");
    const { path, created } = initConfig(repo, force);
    if (!created) {
      console.error(`Arquivo já existe: ${path} (use --force para sobrescrever)`);
      return 1;
    }
    process.stdout.write(`Configuração criada em ${path}\n`);
    return 0;
  }

  if (command === "mcp") {
    const repo = target && !target.startsWith("--") ? resolve(target) : process.cwd();
    startMcpServer(repo);
    return 0;
  }

  if (command === "suggest" && target) {
    const ignore = parseIgnore(rest);
    const minScoreRaw = parseFlag(rest, "--min-score");
    const minScore = minScoreRaw ? Number(minScoreRaw) : 0.15;
    const { suggestions, exitCode, error } = suggest(resolve(target), ignore, Number.isFinite(minScore) ? minScore : 0.15);
    if (error) {
      process.stderr.write(error);
      return exitCode;
    }
    process.stdout.write(renderSuggestions(suggestions));
    return exitCode;
  }

  if (command === "check" && target) {
    const out = parseFlag(rest, "--out");
    const ignore = parseIgnore(rest);
    const formatRaw = parseFlag(rest, "--format");
    if (formatRaw && !["markdown", "json", "sarif"].includes(formatRaw)) {
      console.error(`Formato inválido: ${formatRaw}. Use markdown, json ou sarif.`);
      return 2;
    }
    const { report, exitCode } = check(resolve(target), ignore, formatRaw as ReportFormat | undefined);
    if (out) writeFileSync(out, report);
    process.stdout.write(report);
    return exitCode;
  }

  console.error(USAGE);
  return 2;
}

process.exitCode = main(process.argv.slice(2));
