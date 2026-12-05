// Stop: before Claude finishes a turn, make sure the project typechecks.
// If it doesn't, exit 2 so Claude sees the errors and keeps working.
// stop_hook_active guards against infinite loops (we only push back once per stop).
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {
  process.exit(0);
}

if (input.stop_hook_active) process.exit(0);
if (!existsSync("tsconfig.json") || !existsSync("node_modules")) process.exit(0);

try {
  execFileSync("npx", ["--no-install", "tsc", "--noEmit", "--pretty", "false"], {
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
    encoding: "utf8",
  });
  process.exit(0);
} catch (err) {
  const out = `${err.stdout ?? ""}${err.stderr ?? ""}`.split("\n").slice(0, 40).join("\n");
  console.error(`TypeScript errors remain. Fix them before finishing:\n${out}`);
  process.exit(2);
}
