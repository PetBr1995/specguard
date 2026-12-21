// @req RF3
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import type { SourceFile, SpecGuardConfig } from "../types";
import { IGNORED_DIRS, isConfigFile, isLinkOnlyFile, isSourceFile, isTestFile } from "./classify";

/** Percorre o repositório e devolve os arquivos-fonte (I/O — borda do sistema). */
export function scanRepo(root: string, ignore: string[] = []): SourceFile[] {
  const ignored = new Set([...IGNORED_DIRS, ...ignore]);
  const files: SourceFile[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!ignored.has(entry.name) && !entry.name.startsWith(".")) walk(join(dir, entry.name));
        continue;
      }
      const rel = relative(root, join(dir, entry.name)).replace(/\\/g, "/");
      const linkOnly = isLinkOnlyFile(rel);
      if ((!isSourceFile(rel) && !linkOnly) || isConfigFile(rel)) continue;
      const content = readFileSync(join(dir, entry.name), "utf8");
      if (linkOnly && !content.includes("@req")) continue;
      files.push({ path: rel, isTest: isTestFile(rel), content });
    }
  };
  walk(root);
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

function collectMarkdown(target: string, defaultName: string): string[] {
  if (!existsSync(target)) return [];
  if (statSync(target).isFile()) return [target];
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === defaultName) found.push(full);
    }
  };
  walk(target);
  return found;
}

/** Encontra specs e tasks usando `.specguardrc.json` ou padrão `specs/{spec,tasks}.md`. */
export function findSpecFiles(root: string, config: SpecGuardConfig = {}): { specs: string[]; tasks: string[] } {
  const specTargets = config.specs?.length ? config.specs : ["specs"];
  const taskTargets = config.tasks?.length ? config.tasks : ["specs"];

  const specs = new Set<string>();
  const tasks = new Set<string>();

  for (const rel of specTargets) {
    for (const file of collectMarkdown(resolve(root, rel), "spec.md")) specs.add(file);
  }
  for (const rel of taskTargets) {
    for (const file of collectMarkdown(resolve(root, rel), "tasks.md")) tasks.add(file);
  }

  return { specs: [...specs].sort(), tasks: [...tasks].sort() };
}
