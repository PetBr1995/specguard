// @req US5 RF11 RNF1 RNF3
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { analyzeRepo } from "../check";
import { renderJson } from "../report/formats";
import { renderReport, stripId } from "../report/markdown";
import type { RequirementStatus } from "../types";

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string };
}

const PROTOCOL_VERSION = "2024-11-05";

const TOOLS = [
  {
    name: "list_requirements",
    description: "Lista os requisitos extraídos das specs do repositório com seu status atual (testado, implementado, ausente ou planejado).",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Caminho do repositório (padrão: diretório atual do servidor)." },
        status: {
          type: "string",
          enum: ["testado", "implementado", "ausente", "planejado"],
          description: "Filtra requisitos por status.",
        },
        ignore: { type: "array", items: { type: "string" }, description: "Pastas adicionais ignoradas." },
      },
    },
  },
  {
    name: "check_requirement",
    description: "Verifica em detalhes um requisito específico (ex.: RF1, US5), retornando status, arquivos de código e arquivos de teste vinculados.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Identificador do requisito (ex.: RF1, RNF2, US1)." },
        path: { type: "string", description: "Caminho do repositório (padrão: diretório atual do servidor)." },
        ignore: { type: "array", items: { type: "string" }, description: "Pastas adicionais ignoradas." },
      },
      required: ["id"],
    },
  },
  {
    name: "coverage_report",
    description: "Gera o relatório completo de cobertura e rastreabilidade da spec em Markdown ou JSON.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Caminho do repositório (padrão: diretório atual do servidor)." },
        ignore: { type: "array", items: { type: "string" }, description: "Pastas adicionais ignoradas." },
        format: {
          type: "string",
          enum: ["markdown", "json"],
          description: "Formato de saída (padrão: markdown).",
        },
      },
    },
  },
];

function toolText(text: string, isError = false) {
  return { content: [{ type: "text", text }], ...(isError ? { isError: true } : {}) };
}

function callTool(name: string, args: Record<string, unknown>, defaultRoot: string) {
  const repoPath = resolve(typeof args.path === "string" && args.path ? args.path : defaultRoot);
  const ignore = Array.isArray(args.ignore) ? args.ignore.map(String) : [];

  const analysis = analyzeRepo(repoPath, ignore);
  if (!analysis) {
    return toolText(`Nenhum arquivo de spec encontrado em ${repoPath}`, true);
  }

  if (name === "list_requirements") {
    const statusFilter = typeof args.status === "string" ? (args.status as RequirementStatus) : undefined;
    const items = analysis.result.requirements
      .filter((r) => !statusFilter || r.status === statusFilter)
      .map((r) => ({
        id: r.requirement.id,
        text: stripId(r.requirement.text, r.requirement.id),
        status: r.status,
        codeFiles: r.codeFiles,
        testFiles: r.testFiles,
      }));
    return toolText(JSON.stringify({ total: items.length, requirements: items }, null, 2));
  }

  if (name === "check_requirement") {
    const id = typeof args.id === "string" ? args.id.trim().toUpperCase() : "";
    if (!id) return toolText("Parâmetro obrigatório 'id' não informado.", true);
    const match = analysis.result.requirements.find((r) => r.requirement.id.toUpperCase() === id);
    if (!match) return toolText(`Requisito '${id}' não encontrado nas specs de ${repoPath}.`, true);
    return toolText(
      JSON.stringify(
        {
          id: match.requirement.id,
          text: stripId(match.requirement.text, match.requirement.id),
          specPath: match.requirement.specPath,
          planned: match.requirement.planned,
          status: match.status,
          codeFiles: match.codeFiles,
          testFiles: match.testFiles,
        },
        null,
        2,
      ),
    );
  }

  if (name === "coverage_report") {
    const format = args.format === "json" ? "json" : "markdown";
    const output = format === "json" ? renderJson(analysis.result) : renderReport(analysis.result);
    return toolText(output);
  }

  return toolText(`Tool desconhecida: ${name}`, true);
}

/** Processa uma requisição JSON-RPC 2.0 do protocolo MCP (função pura e testável). */
export function handleMcpRequest(req: JsonRpcRequest, defaultRoot = process.cwd()): JsonRpcResponse | null {
  if (req.method === "notifications/initialized" || req.id === undefined) {
    return null;
  }

  const id = req.id ?? null;

  if (req.method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: "specguard", version: "0.2.0" },
      },
    };
  }

  if (req.method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (req.method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  }

  if (req.method === "tools/call") {
    const params = req.params ?? {};
    const name = typeof params.name === "string" ? params.name : "";
    const args = (params.arguments && typeof params.arguments === "object"
      ? params.arguments
      : {}) as Record<string, unknown>;
    return { jsonrpc: "2.0", id, result: callTool(name, args, defaultRoot) };
  }

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${req.method}` },
  };
}

/** Inicia o servidor MCP em modo stdio (JSON-RPC delimitado por linha). */
export function startMcpServer(defaultRoot = process.cwd()): void {
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed) as JsonRpcRequest;
      const res = handleMcpRequest(req, defaultRoot);
      if (res) process.stdout.write(JSON.stringify(res) + "\n");
    } catch {
      const err: JsonRpcResponse = {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      };
      process.stdout.write(JSON.stringify(err) + "\n");
    }
  });
}
