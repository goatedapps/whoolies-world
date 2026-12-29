import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";

const serverUrl = process.env.MULTIPLAYER_URL || "https://whoolies-world-multiplayer.onrender.com";
const url = new URL(serverUrl);
if (url.protocol !== "https:" && url.protocol !== "wss:") {
  throw new Error("The public multiplayer URL must use HTTPS or WSS.");
}
await mkdir("dist/three", { recursive: true });
await cp("public", "dist", { recursive: true });
for (const file of ["three.module.js", "three.core.js"]) {
  await cp("node_modules/three/build/" + file, "dist/three/" + file);
}
await cp("node_modules/three/LICENSE", "dist/three/LICENSE");
await writeFile("dist/multiplayer-config.js", "export const MULTIPLAYER_URL = " + JSON.stringify(url.href) + ";\n");
const modules = (await readdir("dist")).filter((file) => file.endsWith(".js")).sort();
const files = [...modules, "style.css", "three/three.module.js", "three/three.core.js"];
const hash = createHash("sha256");
for (const file of files) hash.update(await readFile("dist/" + file));
const release = hash.digest("hex").slice(0, 12);
for (const file of [...modules, "three/three.module.js"]) {
  const path = "dist/" + file;
  const source = await readFile(path, "utf8");
  await writeFile(path, source.replace(/(\bfrom\s+["'])(\.\/[^"']+\.js)(["'])/g, `$1$2?v=${release}$3`));
}
const html = await readFile("dist/index.html", "utf8");
await writeFile("dist/index.html", html.replace(/(\.\/(?:style\.css|game\.js|three\/three\.module\.js))(?=["'])/g, `$1?v=${release}`));
await writeFile("dist/.nojekyll", "");
if (existsSync("CNAME")) await writeFile("dist/CNAME", await readFile("CNAME", "utf8"));
