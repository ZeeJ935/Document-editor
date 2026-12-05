// load-env must stay the first import: lib/db reads DATABASE_URL on load.
import "./load-env";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { count } from "drizzle-orm";
import { db } from "@/lib/db";
import { documents, documentShares } from "@/lib/db/schema";
import { seedDemo } from "./seed-demo";

// Restores the demo workspace: deletes ALL documents and shares, then re-runs the idempotent
// seed. Users are kept (the seed upserts them), so signed-in sessions stay valid.
// The local and production apps share one database, so this always asks first
// (`--yes` skips the prompt for scripted use).

function targetHost(): string {
  try {
    // Host only: never print the full connection string (it holds the password).
    return new URL(process.env.DATABASE_URL ?? "").host || "(unknown host)";
  } catch {
    return "(unparseable DATABASE_URL)";
  }
}

async function confirm(host: string): Promise<boolean> {
  if (process.argv.includes("--yes")) return true;
  console.log(`Target database: ${host}`);
  console.log("This database is shared with the live (production) app.");
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    const answer = await rl.question(
      `Type "reset" to delete ALL documents and shares on ${host}: `,
    );
    return answer.trim() === "reset";
  } finally {
    rl.close();
  }
}

async function main() {
  const host = targetHost();
  if (!(await confirm(host))) {
    console.log("Aborted. Nothing was changed.");
    process.exit(1);
  }

  const [[{ docs }], [{ shares }]] = await Promise.all([
    db.select({ docs: count() }).from(documents),
    db.select({ shares: count() }).from(documentShares),
  ]);
  // Shares would cascade with their documents; deleting them first keeps the counts honest.
  // No transaction (neon-http), but the seed is idempotent, so re-running recovers from a
  // failure part-way through.
  await db.delete(documentShares);
  await db.delete(documents);

  const seeded = await seedDemo();
  console.log(
    [
      "",
      "Demo data reset.",
      `  Deleted: ${docs} documents, ${shares} shares`,
      `  Seeded:  ${seeded.users} users, ${seeded.docsCreated} documents, ${seeded.shares} shares`,
      `  Target:  ${host}`,
    ].join("\n"),
  );
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
