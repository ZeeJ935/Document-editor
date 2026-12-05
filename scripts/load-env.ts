import { config } from "dotenv";

// Imported first by scripts so env vars exist before lib/db evaluates (module imports run in order).
config({ path: ".env.local", quiet: true });
