import { AsyncLocalStorage } from "node:async_hooks";
import { A2A_PROTOCOL_VERSION, type AgentCard, type SendMessageRequest } from "@a2a-js/sdk";
import { UnsupportedOperationError } from "@a2a-js/sdk/errors";
import type { A2ARequestHandler } from "@a2a-js/sdk/server";
import { agentCardHandler, jsonRpcHandler, UserBuilder } from "@a2a-js/sdk/server/express";
import express, { type Express, type ErrorRequestHandler } from "express";
import { MAX_BODY_BYTES } from "./contracts.js";
import { createGenerator } from "./generator.js";
import { SlideWriterExecutor, type Generate } from "./executor.js";
import { renderSlide } from "./render.js";
import { readPort } from "./settings.js";

function unsupported(): Promise<never> { return Promise.reject(new UnsupportedOperationError("Only synchronous SendMessage is supported.")); }

/** Direct SDK handler intentionally avoids DefaultRequestHandler's failed-task/input-history fallback. */
class WriterHandler implements A2ARequestHandler {
  constructor(private readonly card: AgentCard, private readonly executor: SlideWriterExecutor, private readonly signal: () => AbortSignal | undefined) {}
  async getAgentCard() { return this.card; }
  getAuthenticatedExtendedAgentCard = unsupported;
  getTask = unsupported;
  cancelTask = unsupported;
  createTaskPushNotificationConfig = unsupported;
  getTaskPushNotificationConfig = unsupported;
  listTaskPushNotificationConfigs = unsupported;
  deleteTaskPushNotificationConfig = unsupported;
  listTasks = unsupported;
  async sendMessage(params: SendMessageRequest) {
    if (params.configuration?.returnImmediately) throw new UnsupportedOperationError("Nonblocking tasks are not supported.");
    return this.executor.run(params.message, this.signal());
  }
  async *sendMessageStream(): AsyncGenerator<never> { throw new UnsupportedOperationError("Streaming is not supported."); }
  async *resubscribe(): AsyncGenerator<never> { throw new UnsupportedOperationError("Tasks are not supported."); }
}

/** Creates a loopback-only app without listening. Caller owns the server and optional shutdown signal. */
export function createApp(port = 8003, options: { generate?: Generate; shutdownSignal?: AbortSignal } = {}): Express {
  readPort(String(port));
  const card: AgentCard = {
    name: "html-slide-writer", description: "Generate one portable interactive HTML slide from a structured plan.",
    version: "0.1.0",
    supportedInterfaces: [{ url: `http://127.0.0.1:${port}/`, protocolBinding: "JSONRPC", protocolVersion: A2A_PROTOCOL_VERSION, tenant: "" }],
    provider: undefined, capabilities: { streaming: false, pushNotifications: false, extendedAgentCard: false, extensions: [] },
    securitySchemes: {}, securityRequirements: [], signatures: [],
    defaultInputModes: ["application/json"], defaultOutputModes: ["application/json"],
    skills: [{ id: "write-html-slide", name: "Write HTML slide", description: "A v1 slide plan produces contained HTML/CSS/JS and generation metadata.", tags: ["html", "slide", "interactive"], examples: [], inputModes: ["application/json"], outputModes: ["application/json"], securityRequirements: [] }],
  };
  const signals = new AsyncLocalStorage<AbortSignal>();
  const handler = new WriterHandler(card, new SlideWriterExecutor(options.generate ?? createGenerator({ renderer: renderSlide })), () => signals.getStore());
  const app = express();
  app.disable("x-powered-by");
  app.get("/ping", (_req, res) => { res.type("text/plain").send("pong"); });
  app.use("/.well-known/agent-card.json", agentCardHandler({ agentCardProvider: handler }));
  app.use(express.json({ limit: MAX_BODY_BYTES }));
  app.use((req, res, next) => {
    const controller = new AbortController();
    const abort = () => controller.abort();
    const close = () => { if (!res.writableEnded) abort(); cleanup(); };
    const cleanup = () => { req.removeListener("aborted", abort); res.removeListener("close", close); options.shutdownSignal?.removeEventListener("abort", abort); };
    req.once("aborted", abort); res.once("close", close);
    options.shutdownSignal?.addEventListener("abort", abort, { once: true });
    if (options.shutdownSignal?.aborted) abort();
    signals.run(controller.signal, next);
  });
  app.use("/", jsonRpcHandler({ requestHandler: handler, userBuilder: UserBuilder.noAuthentication }));
  const errors: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    const tooLarge = typeof error === "object" && error !== null && "type" in error && error.type === "entity.too.large";
    res.status(tooLarge ? 413 : 400).json({ jsonrpc: "2.0", id: null, error: { code: -32602, message: tooLarge ? "Request exceeds the body limit." : "Malformed request body." } });
  };
  app.use(errors);
  return app;
}
