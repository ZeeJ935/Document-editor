// Regenerates samples/sample.docx from the same builder the import tests use:
//   npx tsx scripts/write-sample-docx.ts
import { writeFile } from "node:fs/promises";
import { buildSampleDocx } from "./sample-docx";

void (async () => {
  await writeFile("samples/sample.docx", await buildSampleDocx());
  console.log("wrote samples/sample.docx");
})();
