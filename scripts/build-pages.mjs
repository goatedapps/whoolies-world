import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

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
await writeFile("dist/.nojekyll", "");
if (existsSync("CNAME")) await writeFile("dist/CNAME", await readFile("CNAME", "utf8"));
