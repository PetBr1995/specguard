# SpecGuard

> Detecta **spec drift**: o que a spec promete × o que o código entrega.

Em Spec-Driven Development (Spec Kit + Claude Code), specs e código se afastam com o tempo: requisitos ficam sem implementação, tarefas são marcadas ✅ sem teste e aparece código que nenhuma spec pede. O **SpecGuard** lê `specs/**/spec.md` e `tasks.md`, analisa o repositório e gera um relatório de rastreabilidade — e quebra o CI quando algo prometido não foi entregue.

![Demonstração: o check passa, falha quando a spec ganha um requisito sem código e volta a passar quando o requisito é vinculado](docs/demo.gif)

![Comentário do SpecGuard em um pull request, com a cobertura da spec e o status de cada requisito](docs/comentario-pr.jpg)

## Exemplo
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

## Usar como GitHub Action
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
      - uses: PetBr1995/specguard@main
```
O relatório aparece no resumo da execução e em um comentário no pull request, atualizado a cada push. O job falha se houver requisito ausente.

| Entrada | Padrão | Para quê |
|---|---|---|
| `path` | `.` | Pasta a verificar |
| `ignore` | vazio | Pastas ignoradas, separadas por vírgula |
| `comment` | `true` | Liga ou desliga o comentário no PR |

Em PRs vindos de forks o token é somente leitura: o comentário é pulado com um aviso.

## Como vincular código a requisitos
Adicione um comentário no arquivo:
```ts
// @req RF1 RF2
```
```python
# @req RF3
```

## Dogfooding
O próprio SpecGuard é desenvolvido com SDD e verificado por ele mesmo no CI:
`npm run check -- .. --ignore examples,embedder`

## Roadmap
| Fase | Entrega | Stack |
|---|---|---|
| 1 ✅ | CLI determinística com `@req` | TypeScript, Jest |
| 2 | Vínculo semântico (sem marcações) | Python/FastAPI, embeddings, PostgreSQL + pgvector |
| 3 | Veredito do Claude por requisito, citando trechos | Anthropic SDK |
| 4 | Servidor MCP para usar dentro do Claude Code | MCP SDK |
| 5 ✅ | GitHub Action que comenta no PR | GitHub Actions |

Detalhes em `specs/001-specguard-mvp/`.

## Feito com
Claude Code · Spec Kit (SDD) · TypeScript · Python · PostgreSQL/pgvector · Jest · pytest
