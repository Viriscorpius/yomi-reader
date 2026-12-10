import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Generate the cache list from the actual build, including the bundled dictionary
// and paper textures. No network dependency or cache-size exclusion at runtime.
const dist = join(process.cwd(), "dist");
async function filesIn(directory, prefix = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const groups = await Promise.all(entries.map((entry) => {
    const relative = `${prefix}${entry.name}`;
    return entry.isDirectory() ? filesIn(join(directory, entry.name), `${relative}/`) : [relative];
  }));
  return groups.flat().sort();
}
const files = (await filesIn(dist)).filter((file) => file !== "sw.js");
const hash = createHash("sha256");
const template = await readFile(new URL("./service-worker.js", import.meta.url), "utf8");
hash.update(template);
for (const file of files) {
  hash.update(file);
  hash.update(await readFile(join(dist, file)));
}
const version = hash.digest("hex").slice(0, 16);
await writeFile(join(dist, "sw.js"), template
  .replace("__VERSION__", JSON.stringify(version))
  .replace("__FILES__", JSON.stringify(["./", ...files.map((file) => `./${file}`)])));
await writeFile(join(dist, ".nojekyll"), "");
console.log(`Offline cache ${version}: ${files.length} files`);
