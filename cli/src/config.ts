// @req RF3 RF8 RNF3
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ReportFormat, SpecGuardConfig } from "./types";

export const CONFIG_FILENAME = ".specguardrc.json";

const VALID_FORMATS = new Set<ReportFormat>(["markdown", "json", "sarif"]);

export const DEFAULT_CONFIG: Required<SpecGuardConfig> = {
  specs: ["specs"],
  tasks: ["specs"],
  ignore: ["examples"],
  format: "markdown",
};

/** Lê `.specguardrc.json` na raiz do repositório, se existir. */
export function loadConfig(root: string): SpecGuardConfig {
  const filePath = join(root, CONFIG_FILENAME);
  if (!existsSync(filePath)) return {};
  const raw = JSON.parse(readFileSync(filePath, "utf8")) as Record<string, unknown>;
  const config: SpecGuardConfig = {};
  if (Array.isArray(raw.specs)) config.specs = raw.specs.map(String).filter(Boolean);
  if (Array.isArray(raw.tasks)) config.tasks = raw.tasks.map(String).filter(Boolean);
  if (Array.isArray(raw.ignore)) config.ignore = raw.ignore.map(String).filter(Boolean);
  if (typeof raw.format === "string" && VALID_FORMATS.has(raw.format as ReportFormat)) {
    config.format = raw.format as ReportFormat;
  }
  return config;
}

/** Cria um `.specguardrc.json` inicial na raiz do repositório. */
export function initConfig(root: string, force = false): { path: string; created: boolean } {
  const filePath = join(root, CONFIG_FILENAME);
  if (existsSync(filePath) && !force) {
    return { path: filePath, created: false };
  }
  writeFileSync(filePath, JSON.stringify(DEFAULT_CONFIG, null, 2) + "\n", "utf8");
  return { path: filePath, created: true };
}
