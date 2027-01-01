// Checks how much each built package adds to a page, against the limits in size-limits.json. Run `pnpm build` first.
//
// Every entry is bundled and minified with Vite, the way a site would, with the package's peer dependencies left out.
// "load" is what the page gets up front, JavaScript and CSS. "later" is what dynamic imports fetch on demand. Sizes are
// gzipped bytes.
import { appendFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const ENTRY = "virtual:size-entry";

async function measure({ package: name, code }) {
  const dir = join(root, "packages", name);
  const { peerDependencies = {} } = JSON.parse(await readFile(join(dir, "package.json"), "utf8"));
  const peers = Object.keys(peerDependencies);

  const { output } = await build({
    root: dir,
    configFile: false,
    logLevel: "error",
    plugins: [
      {
        name: "size-entry",
        // Inside the package, so its own name resolves through its `exports`, as it does for a site.
        resolveId: (id) => (id === ENTRY ? join(dir, "size-entry.js") : undefined),
        load: (id) => (id.endsWith("size-entry.js") ? code : undefined),
      },
    ],
    build: {
      write: false,
      // Count all CSS and assets as they are, and no helper for preloading chunks.
      assetsInlineLimit: 0,
      modulePreload: false,
      rolldownOptions: {
        input: ENTRY,
        external: (id) => peers.some((peer) => id === peer || id.startsWith(`${peer}/`)),
      },
    },
  });

  const chunks = new Map(output.filter((file) => file.type === "chunk").map((file) => [file.fileName, file]));
  const initial = new Set();
  const visit = (fileName) => {
    const chunk = chunks.get(fileName);
    if (!chunk || initial.has(fileName)) return;
    initial.add(fileName);
    chunk.imports.forEach(visit);
  };
  for (const chunk of chunks.values()) if (chunk.isEntry) visit(chunk.fileName);

  const size = { load: 0, later: 0 };
  for (const file of output) {
    const later = file.type === "chunk" && !initial.has(file.fileName);
    size[later ? "later" : "load"] += gzipSync(file.type === "chunk" ? file.code : file.source).length;
  }
  return size;
}

const entries = JSON.parse(await readFile(join(root, "size-limits.json"), "utf8"));
const rows = [];
let failed = false;
for (const entry of entries) {
  const size = await measure(entry);
  for (const part of ["load", "later"]) {
    const limit = entry[part] ?? 0;
    if (size[part] === 0 && limit === 0) continue;
    const ok = size[part] <= limit;
    failed ||= !ok;
    rows.push({ page: entry.name, part, size: size[part], limit, result: ok ? "ok" : "TOO BIG" });
  }
}

console.table(rows);
if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = rows.map((row) => `| ${Object.values(row).join(" | ")} |`);
  const table = ["| Page | Part | Gzipped bytes | Limit | Result |", "| --- | --- | ---: | ---: | --- |", ...lines];
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `## Package sizes\n\n${table.join("\n")}\n`);
}
if (failed) {
  console.error("Over the limit. Make it smaller, or raise the limit in size-limits.json and say why in the PR.");
  process.exitCode = 1;
}
