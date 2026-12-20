// @req RF7 RF8
import type { LinkResult } from "../types";
import { stripId, summarize } from "./markdown";

/** Serializa o relatório em JSON estruturado para automações e dashboards. */
export function renderJson(result: LinkResult): string {
  const summary = summarize(result);
  return (
    JSON.stringify(
      {
        summary,
        requirements: result.requirements.map((r) => ({
          id: r.requirement.id,
          kind: r.requirement.kind,
          text: stripId(r.requirement.text, r.requirement.id),
          specPath: r.requirement.specPath,
          planned: r.requirement.planned,
          status: r.status,
          codeFiles: r.codeFiles,
          testFiles: r.testFiles,
        })),
        orphanFiles: result.orphanFiles,
        staleTasks: result.staleTasks.map((t) => ({
          id: t.id,
          text: stripId(t.text, t.id),
          refs: t.refs,
        })),
      },
      null,
      2,
    ) + "\n"
  );
}

interface SarifResult {
  ruleId: string;
  level: "error" | "warning";
  message: { text: string };
  locations: Array<{
    physicalLocation: {
      artifactLocation: { uri: string };
    };
  }>;
}

/** Serializa o relatório em SARIF 2.1.0 para integração com GitHub Code Scanning. */
export function renderSarif(result: LinkResult, version = "0.2.0"): string {
  const results: SarifResult[] = [];

  for (const r of result.requirements) {
    if (r.status === "ausente") {
      results.push({
        ruleId: "specguard/missing-requirement",
        level: "error",
        message: {
          text: `Requisito ausente no código: ${r.requirement.id} — ${stripId(r.requirement.text, r.requirement.id)}`,
        },
        locations: [
          {
            physicalLocation: {
              artifactLocation: { uri: r.requirement.specPath.replace(/\\/g, "/") },
            },
          },
        ],
      });
    }
  }

  for (const file of result.orphanFiles) {
    results.push({
      ruleId: "specguard/orphan-code",
      level: "warning",
      message: {
        text: `Arquivo de código sem marcação @req vinculada à spec: ${file}`,
      },
      locations: [
        {
          physicalLocation: {
            artifactLocation: { uri: file.replace(/\\/g, "/") },
          },
        },
      ],
    });
  }

  for (const task of result.staleTasks) {
    results.push({
      ruleId: "specguard/stale-task",
      level: "warning",
      message: {
        text: `Tarefa ${task.id} marcada como concluída, mas cita requisito ausente (${task.refs.join(", ")}).`,
      },
      locations: [
        {
          physicalLocation: {
            artifactLocation: { uri: "specs" },
          },
        },
      ],
    });
  }

  const sarif = {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: {
            name: "SpecGuard",
            version,
            informationUri: "https://github.com/PetBr1995/specguard",
            rules: [
              {
                id: "specguard/missing-requirement",
                shortDescription: { text: "Requisito da spec sem implementação vinculada" },
              },
              {
                id: "specguard/orphan-code",
                shortDescription: { text: "Arquivo de código sem marcação @req" },
              },
              {
                id: "specguard/stale-task",
                shortDescription: { text: "Tarefa concluída que cita requisito ausente" },
              },
            ],
          },
        },
        results,
      },
    ],
  };

  return JSON.stringify(sarif, null, 2) + "\n";
}
