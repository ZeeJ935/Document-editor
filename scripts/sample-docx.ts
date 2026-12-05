// Builds a minimal but real .docx (WordprocessingML in a ZIP) so tests and samples/ don't depend
// on a binary checked in from Word. Covers what import must keep: headings, both list types,
// bold, italic, underline.
import JSZip from "jszip";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

type Run = { text: string; bold?: boolean; italic?: boolean; underline?: boolean };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function run({ text, bold, italic, underline }: Run): string {
  const props = [bold && "<w:b/>", italic && "<w:i/>", underline && '<w:u w:val="single"/>']
    .filter(Boolean)
    .join("");
  return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
}

function para(runs: Run[], opts: { style?: string; numId?: number } = {}): string {
  const pPr = [
    opts.style && `<w:pStyle w:val="${opts.style}"/>`,
    opts.numId && `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${opts.numId}"/></w:numPr>`,
  ]
    .filter(Boolean)
    .join("");
  return `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ""}${runs.map(run).join("")}</w:p>`;
}

const BULLETS = 1;
const NUMBERS = 2;

const body = [
  para([{ text: "Sample document" }], { style: "Heading1" }),
  para([
    { text: "Imported from Word with " },
    { text: "bold", bold: true },
    { text: ", " },
    { text: "italic", italic: true },
    { text: " and " },
    { text: "underlined", underline: true },
    { text: " text." },
  ]),
  para([{ text: "Lists" }], { style: "Heading2" }),
  para([{ text: "First bullet" }], { numId: BULLETS }),
  para([{ text: "Second bullet" }], { numId: BULLETS }),
  para([{ text: "Step one" }], { numId: NUMBERS }),
  para([{ text: "Step two" }], { numId: NUMBERS }),
].join("");

const heading = (id: string, name: string) =>
  `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/></w:style>`;

const abstractNum = (id: number, fmt: string, text: string) =>
  `<w:abstractNum w:abstractNumId="${id}"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${text}"/></w:lvl></w:abstractNum>`;

export async function buildSampleDocx(): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  zip.file(
    "word/_rels/document.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/numbering" Target="numbering.xml"/></Relationships>`,
  );
  zip.file(
    "word/styles.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}>${heading("Heading1", "heading 1")}${heading("Heading2", "heading 2")}</w:styles>`,
  );
  zip.file(
    "word/numbering.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering ${W}>${abstractNum(0, "bullet", "•")}${abstractNum(1, "decimal", "%1.")}<w:num w:numId="${BULLETS}"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="${NUMBERS}"><w:abstractNumId w:val="1"/></w:num></w:numbering>`,
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}</w:body></w:document>`,
  );
  return zip.generateAsync({ type: "uint8array" });
}
