import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) {
  // Fail at startup with an actionable message instead of an opaque driver error on first query.
  throw new Error(
    "DATABASE_URL is not set. Copy .env.example to .env.local (or run `npx vercel env pull .env.local`).",
  );
}

export const db = drizzle(neon(url), { schema });
