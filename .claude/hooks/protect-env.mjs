// PreToolUse: block Claude from reading/editing real env files (secrets).
// .env.example is allowed. Exit code 2 blocks the tool call and sends stderr back to Claude.
import { readFileSync } from "node:fs";
import { basename } from "node:path";

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {
  process.exit(0);
}

const filePath = input?.tool_input?.file_path ?? "";
const name = basename(filePath);

if (/^\.env(\..+)?$/.test(name) && name !== ".env.example") {
  console.error(
    `Blocked: ${name} may contain secrets. Use .env.example for documentation and ask the user for real values.`
  );
  process.exit(2);
}
process.exit(0);
