# SpecGuard

[![CI](https://github.com/PetBr1995/specguard/actions/workflows/ci.yml/badge.svg)](https://github.com/PetBr1995/specguard/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@petbr1995/specguard)](https://www.npmjs.com/package/@petbr1995/specguard)
[![Release](https://img.shields.io/github/v/release/PetBr1995/specguard)](https://github.com/PetBr1995/specguard/releases)
![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=nodedotjs&logoColor=white)
[![Marketplace](https://img.shields.io/badge/GitHub%20Marketplace-SpecGuard-blue?logo=github)](https://github.com/marketplace/actions/specguard-spec-drift-check)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

> Detecta **spec drift**: o que a spec promete × o que o código entrega.

Em Spec-Driven Development (Spec Kit + Claude Code), specs e código se afastam com o tempo: requisitos ficam sem implementação, tarefas são marcadas ✅ sem teste e aparece código que nenhuma spec pede. O **SpecGuard** lê `specs/**/spec.md` (ou caminhos customizados via `.specguardrc.json`) e `tasks.md`, analisa o repositório e gera relatórios de rastreabilidade em **Markdown, JSON ou SARIF** — quebra o CI quando algo prometido não foi entregue e expõe um **servidor MCP** para uso direto dentro do Claude Code, Cursor ou Antigravity.

![Demonstração: o check passa, falha quando a spec ganha um requisito sem código e volta a passar quando o requisito é vinculado](docs/demo.gif)

![Comentário do SpecGuard em um pull request, com a cobertura da spec e o status de cada requisito](docs/comentario-pr.jpg)

## Exemplo rápido

```bash
cd cli && npm install
npm run check -- ../examples/demo-repo
```

```
**Cobertura da spec:** 67% implementado · 33% com teste (3 requisitos ativos)

| Requisito | Status |
|---|---|
| RF1 — Criar tarefa com título obrigatório | ✅ testado |
| RF2 — Listar tarefas | 🟡 implementado (sem teste) |
| RF3 — Excluir tarefa pelo id | ❌ ausente |
| RF4 — Exportar tarefas em CSV (fase 2) | 🗓️ planejado |

🔶 Código fora da spec: src/legacy.ts
⚠️ T004 está ✅ mas o RF3 não existe no código
```

## Comandos da CLI

```bash
# Relatório em Markdown, JSON ou SARIF 2.1.0 (GitHub Code Scanning)
specguard check <caminho-do-repo> [--format markdown|json|sarif] [--out relatorio.md] [--ignore pasta1,pasta2]

# Sugere marcações @req automaticamente para arquivos sem vínculo (modo assistido)
specguard suggest <caminho-do-repo> [--ignore pasta1,pasta2] [--min-score 0.15]

# Cria um arquivo .specguardrc.json inicial na raiz do projeto
specguard init [caminho-do-repo] [--force]

# Inicia o servidor MCP via stdio (Claude Code, Cursor, Antigravity)
specguard mcp [caminho-do-repo]
```

## Configuração opcional (`.specguardrc.json`)

Por padrão o SpecGuard busca `specs/**/spec.md` e `specs/**/tasks.md`, mas você pode apontar para qualquer arquivo (`PRD.md`, `docs/requirements.md`, etc.):

```json
{
  "specs": ["specs", "PRD.md"],
  "tasks": ["specs"],
  "ignore": ["examples", "embedder"],
  "format": "markdown"
}
```

## Servidor MCP (Claude Code · Cursor · Antigravity)

O SpecGuard inclui um servidor **MCP via `stdio`** (sem dependências externas nem banco de dados) com as tools:

| Tool | O que faz |
| --- | --- |
| `list_requirements` | Lista requisitos da spec com filtro opcional por status (`testado`, `implementado`, `ausente`, `planejado`) |
| `check_requirement` | Inspeciona um requisito específico (`RF1`, `US5`, etc.) e os arquivos de código e teste vinculados |
| `coverage_report` | Gera o relatório completo de cobertura em Markdown ou JSON |

Verificado com o cliente oficial do SDK do MCP (`@modelcontextprotocol/sdk`): conecta, lista as 3 tools e executa as chamadas.

![Claude Code consultando o servidor MCP do SpecGuard: pergunta o que falta da spec, chama coverage_report e responde com os requisitos ausentes](docs/demo-mcp.gif)

_Sessão real do Claude Code com o servidor via `npx`, reproduzida em formato de terminal (texto capturado da execução, não gravação de tela)._

No Claude Code, sem clonar nem compilar nada (pacote [`@petbr1995/specguard`](https://www.npmjs.com/package/@petbr1995/specguard) no npm):

```bash
claude mcp add specguard -- npx -y @petbr1995/specguard mcp /caminho/do/seu-repo
```

Ou, em qualquer cliente, com o arquivo de configuração MCP (`npx` baixa a versão mais recente):

```json
{
  "mcpServers": {
    "specguard": {
      "command": "npx",
      "args": ["-y", "@petbr1995/specguard", "mcp", "/caminho/do/seu-repo"]
    }
  }
}
```

Para usar a partir do código-fonte (`cd cli && npm run build`):

```json
{
  "mcpServers": {
    "specguard": {
      "command": "node",
      "args": ["/caminho/para/specguard/cli/dist/cli.js", "mcp", "/caminho/do/seu-repo"]
    }
  }
}
```

## Usar como GitHub Action

Disponível no [GitHub Marketplace](https://github.com/marketplace/actions/specguard-spec-drift-check).

```yaml
on: pull_request

permissions:
  contents: read
  pull-requests: write

jobs:
  specguard:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: PetBr1995/specguard@v0.2.1
```

O relatório aparece no resumo da execução e em um comentário no pull request, atualizado a cada push. O job falha se houver requisito ausente.

| Entrada | Padrão | Para quê |
|---|---|---|
| `path` | `.` | Pasta a verificar |
| `ignore` | vazio | Pastas ignoradas, separadas por vírgula |
| `comment` | `true` | Liga ou desliga o comentário no PR |

Em PRs vindos de forks o token é somente leitura: o comentário é pulado com um aviso.

## Como vincular código a requisitos

Adicione um comentário no arquivo. O SpecGuard varre TypeScript, JavaScript, Python, Go, Java, Kotlin, Rust, Ruby, C# e PHP; arquivos `.yml`, `.yaml`, `.sh` e `.sql` só entram na análise quando têm `@req`:

```ts
// @req RF1 RF2
```

```python
# @req RF3
```

## Dogfooding

O próprio SpecGuard é desenvolvido com SDD e verificado por ele mesmo no CI:

```bash
npm run check -- .. --ignore examples,embedder
```

## Roadmap

| Fase | Entrega | Stack |
|---|---|---|
| 1 ✅ | CLI determinística com `@req`, `.specguardrc.json`, JSON/SARIF e `suggest` | TypeScript, Jest |
| 2 | Vínculo semântico (sem marcações) | Python/FastAPI, embeddings, PostgreSQL + pgvector |
| 3 | Veredito do Claude por requisito, citando trechos | Anthropic SDK |
| 4 ✅ | Servidor MCP (`stdio`) com `list_requirements`, `check_requirement`, `coverage_report` | TypeScript (MCP JSON-RPC) |
| 5 ✅ | GitHub Action que comenta no PR | GitHub Actions |

Detalhes em `specs/001-specguard-mvp/`.

## Feito com

Claude Code · Spec Kit (SDD) · TypeScript · Python · PostgreSQL/pgvector · Jest · pytest · MCP
