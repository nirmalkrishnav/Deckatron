import { createServer } from "node:http";
import { createApp } from "./app.js";
import { readPort } from "./settings.js";

const port = readPort();
const shutdown = new AbortController();
const server = createServer(createApp(port, { shutdownSignal: shutdown.signal }));
server.on("error", () => {
  console.error("HTML slide writer listener failed.");
  process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () => {
  console.info(`HTML slide writer listening at http://127.0.0.1:${port}`);
});
const stop = () => { shutdown.abort(); server.close(); server.closeAllConnections(); };
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
