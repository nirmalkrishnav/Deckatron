import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const result = await build({
  entryPoints: ["browser.ts"], outfile: "dist/runtime.js", bundle: true,
  format: "iife", platform: "browser", target: "es2022", minify: true,
  legalComments: "inline", charset: "ascii", metafile: true,
});
const packages = new Set(Object.keys(result.metafile.inputs).flatMap(input => {
  const suffix = input.replaceAll("\\", "/").split("node_modules/").at(-1);
  if (!input.includes("node_modules") || !suffix) return [];
  const pieces = suffix.split("/");
  return [pieces[0].startsWith("@") ? pieces.slice(0, 2).join("/") : pieces[0]];
}));
const notices = [];
for (const name of packages) {
  const dir = path.join("node_modules", name);
  let notice;
  for (const file of ["LICENSE", "LICENSE.txt", "LICENSE.md", "LICENSE.TXT", "LICENSE.md.txt", "COPYING"]) {
    try { notice = await readFile(path.join(dir, file), "utf8"); break; }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  if (!notice) throw new Error(`Missing redistributed license: ${name}`);
  for (const file of ["NOTICE", "NOTICE.txt", "CopyrightNotice.txt"]) {
    try { notice += `\n${await readFile(path.join(dir, file), "utf8")}`; }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  notices.push(`${name}\n${notice}`);
}
const versions = {};
for (const name of ["react", "react-dom", "echarts", "zrender", "@dagrejs/dagre"]) {
  versions[name] = JSON.parse(await readFile(path.join("node_modules", name, "package.json"), "utf8")).version;
}
await writeFile("dist/runtime.json", JSON.stringify({ versions, notices: notices.join("\n\n") }));
