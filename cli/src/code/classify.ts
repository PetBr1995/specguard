// @req RF3
export const SOURCE_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".py", ".go", ".java", ".kt", ".rs", ".rb", ".cs", ".php"];
/** Arquivos que só entram na análise se tiverem `@req` (workflows, scripts, SQL), para não virarem "código fora da spec". */
export const LINK_ONLY_EXTENSIONS = [".yml", ".yaml", ".sh", ".sql"];
export const IGNORED_DIRS = new Set(["node_modules", "dist", "build", ".git", "coverage", "__pycache__", ".venv"]);

export function isSourceFile(path: string): boolean {
  if (path.endsWith(".d.ts")) return false;
  return SOURCE_EXTENSIONS.some((ext) => path.endsWith(ext));
}

export function isLinkOnlyFile(path: string): boolean {
  return LINK_ONLY_EXTENSIONS.some((ext) => path.endsWith(ext));
}

/** Decide se um arquivo (caminho relativo, com "/") é de teste. */
export function isTestFile(path: string): boolean {
  const p = path.replace(/\\/g, "/");
  return (
    /(^|\/)(tests?|__tests__)\//.test(p) ||
    /\.(test|spec)\.[jt]sx?$/.test(p) ||
    /(^|\/)test_[^/]+\.py$/.test(p) ||
    /_test\.(py|go|rb)$/.test(p) ||
    /_spec\.rb$/.test(p) ||
    /(Test|Tests|IT)\.(java|kt|cs|php)$/.test(p)
  );
}

/** Configs de ferramenta não precisam de @req. */
export function isConfigFile(path: string): boolean {
  return /(^|\/)(jest|vite|vitest|eslint|prettier|babel|webpack|tailwind|postcss)\.config\.[cm]?[jt]s$/.test(path) || /(^|\/)conftest\.py$/.test(path);
}
