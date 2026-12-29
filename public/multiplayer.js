import { MULTIPLAYER_URL } from "./multiplayer-config.js";

export function websocketUrl(pageUrl, serverUrl = MULTIPLAYER_URL) {
  const url = new URL(serverUrl || pageUrl);
  if (url.protocol === "https:") url.protocol = "wss:";
  if (url.protocol === "http:") url.protocol = "ws:";
  if (url.protocol !== "ws:" && url.protocol !== "wss:") throw new Error("Invalid multiplayer server URL");
  url.pathname = "/";
  url.search = "";
  url.hash = "";
  return url.href;
}
