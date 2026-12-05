// PostToolUse: run Prettier on the file Claude just edited (TS/JS/JSON/CSS/MD only).
// Never fails the session: formatting problems are logged, not blocking.
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {
  process.exit(0);
}

const filePath = input?.tool_input?.file_path;
if (!filePath || !existsSync(filePath)) process.exit(0);
if (!/\.(ts|tsx|js|jsx|mjs|json|css|md)$/.test(filePath)) process.exit(0);
if (filePath.includes("node_modules") || filePath.includes("/drizzle/meta/")) process.exit(0);

try {
  execFileSync("npx", ["--no-install", "prettier", "--write", "--log-level", "warn", filePath], {
    stdio: ["ignore", "ignore", "inherit"],
    shell: process.platform === "win32",
  });
} catch {
  // Prettier missing or parse error — don't block.
}
process.exit(0);
