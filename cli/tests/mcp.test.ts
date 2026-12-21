// @req US5 RF11 RNF2
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { handleMcpRequest } from "../src/mcp/server";

const DEMO = resolve(__dirname, "../../examples/demo-repo");

describe("MCP stdio server (RF11)", () => {
  it("responde initialize, ping, notifications e método desconhecido", () => {
    const init = handleMcpRequest({ jsonrpc: "2.0", id: 1, method: "initialize" }, DEMO);
    expect(init?.result).toMatchObject({ serverInfo: { name: "specguard" }, capabilities: { tools: {} } });

    expect(handleMcpRequest({ jsonrpc: "2.0", method: "notifications/initialized" }, DEMO)).toBeNull();
    expect(handleMcpRequest({ jsonrpc: "2.0", id: 2, method: "ping" }, DEMO)?.result).toEqual({});

    const unknown = handleMcpRequest({ jsonrpc: "2.0", id: 3, method: "unknown/method" }, DEMO);
    expect(unknown?.error?.code).toBe(-32601);
  });

  it("lista as 3 tools obrigatórias (list_requirements, check_requirement, coverage_report)", () => {
    const res = handleMcpRequest({ jsonrpc: "2.0", id: 1, method: "tools/list" }, DEMO);
    const names = ((res?.result as { tools: Array<{ name: string }> }).tools).map((t) => t.name);
    expect(names).toEqual(["list_requirements", "check_requirement", "coverage_report"]);
  });

  it("executa list_requirements com e sem filtro de status", () => {
    const all = handleMcpRequest(
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "list_requirements", arguments: { path: DEMO } } },
      DEMO,
    );
    const parsedAll = JSON.parse((all?.result as { content: Array<{ text: string }> }).content[0].text);
    expect(parsedAll.total).toBeGreaterThanOrEqual(3);

    const missing = handleMcpRequest(
      {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "list_requirements", arguments: { path: DEMO, status: "ausente" } },
      },
      DEMO,
    );
    const parsedMissing = JSON.parse((missing?.result as { content: Array<{ text: string }> }).content[0].text);
    expect(parsedMissing.requirements.every((r: { status: string }) => r.status === "ausente")).toBe(true);
  });

  it("executa check_requirement para ID existente e retorna erro para ID inexistente", () => {
    const found = handleMcpRequest(
      { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "check_requirement", arguments: { id: "rf1" } } },
      DEMO,
    );
    const payload = JSON.parse((found?.result as { content: Array<{ text: string }> }).content[0].text);
    expect(payload.id).toBe("RF1");
    expect(payload.status).toBe("testado");

    const notFound = handleMcpRequest(
      { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "check_requirement", arguments: { id: "RF999" } } },
      DEMO,
    );
    expect((notFound?.result as { isError?: boolean }).isError).toBe(true);
  });

  it("executa coverage_report em Markdown e JSON, e trata tool desconhecida / repo sem spec", () => {
    const md = handleMcpRequest(
      { jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "coverage_report", arguments: { format: "markdown" } } },
      DEMO,
    );
    expect((md?.result as { content: Array<{ text: string }> }).content[0].text).toContain("Cobertura da spec");

    const json = handleMcpRequest(
      { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "coverage_report", arguments: { format: "json" } } },
      DEMO,
    );
    expect(JSON.parse((json?.result as { content: Array<{ text: string }> }).content[0].text).summary).toBeDefined();

    const badTool = handleMcpRequest(
      { jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "nope", arguments: {} } },
      DEMO,
    );
    expect((badTool?.result as { isError?: boolean }).isError).toBe(true);

    const noSpec = handleMcpRequest(
      { jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "list_requirements", arguments: { path: resolve(__dirname, "..") } } },
      DEMO,
    );
    expect((noSpec?.result as { isError?: boolean }).isError).toBe(true);
  });
});

describe("versão do servidor MCP", () => {
  it("é igual à versão do package.json (evita divergência entre release e servidor)", () => {
    const pkg = JSON.parse(readFileSync(resolve(__dirname, "../package.json"), "utf8")) as { version: string };
    const init = handleMcpRequest({ jsonrpc: "2.0", id: 1, method: "initialize" }, DEMO);
    expect((init?.result as { serverInfo: { version: string } }).serverInfo.version).toBe(pkg.version);
  });
});
