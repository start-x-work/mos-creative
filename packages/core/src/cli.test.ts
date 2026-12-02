import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const coreRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

describe("mos-creative guard", () => {
  it("does not import a network client", () => {
    const source = readFileSync(new URL("./cli.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(
      /from "node:(http|https|net)"|globalThis\.fetch|\bfetch\(/,
    );
  });

  it("prints the notice and exits 3 on a warning", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "mos-creative-guard-"));
    const file = path.join(dir, "copy.txt");
    writeFileSync(file, "この方法なら必ず成果が出ます。");
    const result = spawnSync(
      process.execPath,
      [
        "dist/cli.js",
        "guard",
        file,
        "--format",
        "json",
        "--fail-on",
        "attention",
      ],
      { cwd: coreRoot, encoding: "utf8" },
    );
    expect(result.status).toBe(3);
    const output = JSON.parse(result.stdout ?? "");
    expect(output.notice).toBe(
      "気づきの提供であり、法的な審査の代わりではありません",
    );
    expect(
      output.findings.some(
        (finding: { ruleId: string }) => finding.ruleId === "assertion",
      ),
    ).toBe(true);
    expect(JSON.stringify(output.findings[0])).not.toMatch(
      /suggestion|replacement/,
    );
  });
});
