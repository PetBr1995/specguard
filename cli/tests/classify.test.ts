// @req RF3 RNF2
import { isConfigFile, isLinkOnlyFile, isSourceFile, isTestFile } from "../src/code/classify";

describe("isTestFile", () => {
  it.each([
    ["tests/app.test.ts", true],
    ["src/__tests__/x.ts", true],
    ["src/user.spec.tsx", true],
    ["embedder/tests/test_chunking.py", true],
    ["pkg/chunk_test.py", true],
    ["pkg/user_test.go", true],
    ["src/test/java/UserTest.java", true],
    ["app/UserServiceTests.cs", true],
    ["spec/user_spec.rb", true],
    ["src/app.ts", false],
    ["pkg/user.go", false],
    ["src/contest.py", false],
  ])("%s → %s", (path, expected) => {
    expect(isTestFile(path)).toBe(expected);
  });
});

describe("isSourceFile", () => {
  it("aceita TS/JS/Python e ignora .d.ts e outros", () => {
    expect(isSourceFile("a.ts")).toBe(true);
    expect(isSourceFile("a.py")).toBe(true);
    expect(isSourceFile("types.d.ts")).toBe(false);
    expect(isSourceFile("README.md")).toBe(false);
  });
  it("aceita Go, Java, Kotlin, Rust, Ruby, C# e PHP", () => {
    for (const f of ["main.go", "A.java", "A.kt", "lib.rs", "a.rb", "A.cs", "a.php"]) expect(isSourceFile(f)).toBe(true);
  });
  it("YAML, shell e SQL são só de vínculo, não código", () => {
    expect(isLinkOnlyFile("action.yml")).toBe(true);
    expect(isLinkOnlyFile("db/init.sql")).toBe(true);
    expect(isSourceFile("action.yml")).toBe(false);
    expect(isLinkOnlyFile("src/app.ts")).toBe(false);
  });
});

describe("isConfigFile", () => {
  it("reconhece configs de ferramenta", () => {
    expect(isConfigFile("cli/jest.config.js")).toBe(true);
    expect(isConfigFile("embedder/conftest.py")).toBe(true);
    expect(isConfigFile("src/config.ts")).toBe(false);
  });
});
