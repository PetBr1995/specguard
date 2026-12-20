// @req US1 RF7 RF8 RNF3 — sem rede, sem banco, sem chave de API
import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { findSpecFiles, scanRepo } from "./code/scan";
import { loadConfig } from "./config";
import { linkExplicit } from "./link/explicit";
import { suggestLinks } from "./link/suggest";
import { renderJson, renderSarif } from "./report/formats";
import { exitCodeFor, renderReport } from "./report/markdown";
import { parseSpec, parseTasks } from "./spec/parse";
import type { LinkResult, LinkSuggestion, ReportFormat, Requirement, SourceFile } from "./types";

export interface AnalysisOutput {
  result: LinkResult;
  requirements: Requirement[];
  files: SourceFile[];
  format: ReportFormat;
}

/** Analisa um repositório completo respeitando `.specguardrc.json` e `ignore`. */
export function analyzeRepo(root: string, ignore: string[] = [], format?: ReportFormat): AnalysisOutput | null {
  const config = loadConfig(root);
  const { specs, tasks: taskFiles } = findSpecFiles(root, config);
  if (specs.length === 0) return null;

  const mergedIgnore = [...new Set([...(config.ignore ?? []), ...ignore.filter(Boolean)])];
  const requirements = specs.flatMap((p) => parseSpec(readFileSync(p, "utf8"), relative(root, p)));
  const tasks = taskFiles.flatMap((p) => parseTasks(readFileSync(p, "utf8")));
  const files = scanRepo(root, mergedIgnore);
  const result = linkExplicit(requirements, files, tasks);
  return { result, requirements, files, format: format ?? config.format ?? "markdown" };
}

/** Orquestra: lê specs, varre código, vincula e gera relatório (Markdown, JSON ou SARIF). */
export function check(
  root: string,
  ignore: string[] = [],
  format?: ReportFormat,
): { report: string; exitCode: number } {
  const analysis = analyzeRepo(root, ignore, format);
  if (!analysis) {
    return { report: `Nenhum spec.md encontrado em ${root}/specs\n`, exitCode: 2 };
  }
  const { result, format: outFormat } = analysis;
  const report =
    outFormat === "json"
      ? renderJson(result)
      : outFormat === "sarif"
        ? renderSarif(result)
        : renderReport(result);
  return { report, exitCode: exitCodeFor(result) };
}

/** Sugere marcações `@req` para arquivos sem vínculo no repositório. */
export function suggest(
  root: string,
  ignore: string[] = [],
  minScore = 0.15,
): { suggestions: LinkSuggestion[]; exitCode: number; error?: string } {
  const analysis = analyzeRepo(root, ignore);
  if (!analysis) {
    return { suggestions: [], exitCode: 2, error: `Nenhum spec.md encontrado em ${root}/specs\n` };
  }
  return { suggestions: suggestLinks(analysis.requirements, analysis.files, minScore), exitCode: 0 };
}
