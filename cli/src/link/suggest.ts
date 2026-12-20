// @req US2 RF4 RF6 RNF3
import type { LinkSuggestion, Requirement, SourceFile } from "../types";
import { stripId } from "../report/markdown";
import { extractReqTags } from "./explicit";

const STOPWORDS = new Set([
  "para", "com", "sem", "por", "uma", "uns", "das", "dos", "que", "nao", "mais",
  "como", "pelo", "pela", "sobre", "entre", "cada", "todo", "toda", "quando",
  "onde", "ser", "esta", "este", "essa", "esse", "isso", "the", "and", "for",
  "with", "from", "that", "this", "into", "return", "const", "export", "import",
  "function", "class", "interface", "type", "string", "number", "boolean", "void",
  "async", "await", "true", "false", "null", "undefined", "from", "self", "none",
]);

/** Normaliza texto e extrai tokens significativos (suporta camelCase, snake_case e acentos). */
export function tokenize(text: string): Set<string> {
  const expanded = text.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_/.-]+/g, " ");
  const normalized = expanded
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const tokens = new Set<string>();
  for (const word of normalized.split(/[^a-z0-9]+/)) {
    if (word.length >= 3 && !STOPWORDS.has(word)) tokens.add(word);
  }
  return tokens;
}

function commentSyntaxFor(filePath: string, reqIds: string[]): string {
  const prefix = filePath.endsWith(".py") ? "#" : "//";
  return `${prefix} @req ${reqIds.join(" ")}`;
}

/** Sugere marcações `@req` para arquivos sem vínculo com base em sobreposição léxica. */
export function suggestLinks(
  requirements: Requirement[],
  files: SourceFile[],
  minScore = 0.15,
): LinkSuggestion[] {
  const activeReqs = requirements.filter((r) => !r.planned);
  const reqTokens = activeReqs.map((req) => ({
    req,
    tokens: tokenize(stripId(req.text, req.id)),
  }));

  const suggestions: LinkSuggestion[] = [];

  for (const file of files) {
    if (extractReqTags(file.content).length > 0) continue;
    const fileTokens = tokenize(`${file.path} ${file.content.slice(0, 4000)}`);
    if (fileTokens.size === 0) continue;

    let best: { req: Requirement; score: number } | null = null;
    for (const { req, tokens } of reqTokens) {
      if (tokens.size === 0) continue;
      let matches = 0;
      for (const tok of tokens) {
        if (fileTokens.has(tok)) matches++;
      }
      const score = matches / tokens.size;
      if (score >= minScore && (!best || score > best.score)) {
        best = { req, score };
      }
    }

    if (best) {
      suggestions.push({
        file: file.path,
        requirementId: best.req.id,
        requirementText: stripId(best.req.text, best.req.id),
        score: Math.round(best.score * 100) / 100,
        comment: commentSyntaxFor(file.path, [best.req.id]),
      });
    }
  }

  return suggestions.sort((a, b) => b.score - a.score || a.file.localeCompare(b.file));
}

/** Renderiza sugestões de `@req` em Markdown legível para revisão humana (--dry-run). */
export function renderSuggestions(suggestions: LinkSuggestion[]): string {
  if (suggestions.length === 0) {
    return "Nenhuma sugestão de vínculo encontrada para arquivos sem `@req`.\n";
  }
  const lines = [
    "# SpecGuard — sugestões de marcação `@req`",
    "",
    "| Arquivo | Requisito sugerido | Confiança | Comentário sugerido |",
    "|---|---|---|---|",
    ...suggestions.map(
      (s) =>
        `| \`${s.file}\` | **${s.requirementId}** — ${s.requirementText.replace(/\|/g, "\\|")} | ${Math.round(s.score * 100)}% | \`${s.comment}\` |`,
    ),
  ];
  return lines.join("\n") + "\n";
}
