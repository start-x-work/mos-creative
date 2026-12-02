#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { defineCommand, runMain } from "citty";
import {
  assertPublishedRuleMetadata,
  BUILTIN_RULE_SETS,
  type GuardRuleSet,
  runGuard,
} from "./guard/guard";

const NOTICE = "気づきの提供であり、法的な審査の代わりではありません";
const BANNED_KEYS = ["suggestion", "replacement", "rewrite", "alternative"];

class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UsageError";
  }
}

function readUserRules(file: string): GuardRuleSet {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    throw new UsageError("追加の辞書を読めません");
  }
  const text = JSON.stringify(parsed);
  if (BANNED_KEYS.some((key) => text.includes(`"${key}"`))) {
    throw new UsageError("追加の辞書に、書き換えの案の欄があります");
  }
  const record = parsed as { set?: unknown; rules?: unknown };
  if (typeof record.set !== "string" || !Array.isArray(record.rules)) {
    throw new UsageError("追加の辞書の形が違います");
  }
  return record as GuardRuleSet;
}

const main = defineCommand({
  meta: {
    name: "mos-creative",
    description: "Expression guard for a local text file. No network.",
  },
  subCommands: {
    guard: defineCommand({
      meta: {
        name: "guard",
        description:
          "Check a local text file against the expression dictionaries",
      },
      args: {
        file: {
          type: "positional",
          required: true,
          description: "Text file to check",
        },
        set: {
          type: "string",
          default: "general",
          description: "Comma-separated dictionary names",
        },
        rules: {
          type: "string",
          description: "Extra local dictionary JSON",
        },
        format: {
          type: "string",
          default: "text",
          description: "text or json",
        },
        "fail-on": {
          type: "string",
          description: "Exit 3 when a warning is present. Supported: attention",
        },
      },
      run({ args }) {
        try {
          assertPublishedRuleMetadata(Object.values(BUILTIN_RULE_SETS));
          let text: string;
          try {
            text = readFileSync(String(args.file), "utf8");
          } catch {
            throw new UsageError("ファイルを読めません");
          }
          const names = String(args.set)
            .split(",")
            .map((name) => name.trim())
            .filter((name) => name.length > 0);
          const selected = [BUILTIN_RULE_SETS.general];
          for (const name of names) {
            const ruleSet = BUILTIN_RULE_SETS[name];
            if (name !== "general" && ruleSet) selected.push(ruleSet);
          }
          const extra = args.rules ? [readUserRules(String(args.rules))] : [];
          const report = runGuard(text, [...selected, ...extra]);
          const payload = { notice: NOTICE, ...report };
          if (args.format === "json") {
            console.log(JSON.stringify(payload));
          } else {
            console.log(NOTICE);
            for (const finding of report.findings) {
              console.log(
                `${finding.severity}\t${finding.ruleId}\t${finding.match}\t${finding.point}`,
              );
            }
          }
          if (
            args["fail-on"] === "attention" &&
            report.findings.some((finding) => finding.severity === "warning")
          ) {
            process.exitCode = 3;
          }
        } catch (error) {
          if (error instanceof UsageError) {
            console.error(error.message);
            process.exitCode = 2;
            return;
          }
          throw error;
        }
      },
    }),
  },
});

runMain(main);
