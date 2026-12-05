// load-env must stay the first import: lib/db (via seed-demo) reads DATABASE_URL on load.
import "./load-env";
import { seedDemo } from "./seed-demo";

seedDemo().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
