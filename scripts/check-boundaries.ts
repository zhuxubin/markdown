// Architecture boundaries from CLAUDE.md, checked mechanically.
// Run via `bun run check:boundaries` (part of `bun run check`).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

type Rule = { applies: (file: string) => boolean; forbidden: RegExp; why: string };

const rules: Rule[] = [
  {
    applies: (f) => f.startsWith("src/components/") || f === "src/App.vue",
    // Value imports of the generated Go client; `import type` is fine.
    forbidden: /^\s*import\s+(?!type\b)[^;]*from\s+["'](\.\.?\/)+mygo["']/m,
    why: "components only read Workspace state and call its operations; reach Go through the Workspace Backend",
  },
  {
    applies: (f) => f.startsWith("src/workspace/") && !f.endsWith("useWorkspace.ts") && !f.endsWith(".test.ts"),
    forbidden: /^\s*import\s[^;]*from\s+["']vue["']/m,
    why: "useWorkspace.ts is the only Vue glue in src/workspace/",
  },
];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const failures = walk("src")
  .map((path) => relative(".", path))
  .filter((file) => /\.(ts|vue)$/.test(file))
  .flatMap((file) => {
    const source = readFileSync(file, "utf8");
    return rules.filter((r) => r.applies(file) && r.forbidden.test(source)).map((r) => `${file}: ${r.why}`);
  });

if (failures.length) {
  console.error("Boundary check failed:\n" + failures.map((f) => "  " + f).join("\n"));
  process.exit(1);
}
console.log("Boundary check passed.");
