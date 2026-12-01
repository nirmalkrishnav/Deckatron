import { randomUUID } from "node:crypto";
import { Role, type Message } from "@a2a-js/sdk";
import { RequestMalformedError, UnsupportedOperationError, InvalidAgentResponseError } from "@a2a-js/sdk/errors";
import { trace, SpanKind, SpanStatusCode } from "@opentelemetry/api";
import { SlideError, type FailureCategory } from "./contracts.js";
import type { SlideResult } from "./generator.js";

/** One synchronous generation. The caller owns cancellation; no task store or input history is retained. */
export type Generate = (input: unknown, signal?: AbortSignal) => Promise<SlideResult>;

/** Logs fixed categories, safe HTTP status, server correlation and trace IDs, never exception/input text. */
export function logFailure(category: FailureCategory, correlation: string, providerHttpStatus?: number): void {
  const span = trace.getActiveSpan()?.spanContext();
  console.error(JSON.stringify({
    timestamp: new Date().toISOString(), severity_text: "ERROR", severity_number: 17,
    body: `Slide generation failed: ${category}`,
    resource: { "service.name": "html-slide-writer", "service.version": "0.1.0", "deployment.environment": "local" },
    attributes: {
      "error.type": category, correlation,
      ...(typeof providerHttpStatus === "number" && Number.isInteger(providerHttpStatus) && providerHttpStatus >= 100 && providerHttpStatus <= 599
        ? { "http.response.status_code": providerHttpStatus } : {}),
    },
    ...(span && span.traceId !== "00000000000000000000000000000000" ? { trace_id: span.traceId, span_id: span.spanId } : {}),
  }));
}

/** Safe direct Message executor; one active generation, no queue and no SDK failed-task fallback. */
export class SlideWriterExecutor {
  private active = false;
  constructor(private readonly generate: Generate) {}

  /** Rejects unsupported parts/roles before expensive work; errors are sanitized at this boundary. */
  async run(message: Message | undefined, signal?: AbortSignal): Promise<Message> {
    const correlation = randomUUID();
    return trace.getTracer("html-slide-writer", "0.1.0").startActiveSpan("SendMessage", { kind: SpanKind.SERVER }, async (span): Promise<Message> => {
      try {
        if (!message) throw new SlideError("invalid-plan");
        const parts = message.parts;
        if (message.role !== Role.ROLE_USER || parts.filter(p => p.content?.$case === "data").length !== 1 ||
          parts.some(p => p.content?.$case !== "data" && p.content?.$case !== "text") || message.taskId) throw new SlideError("invalid-plan");
        if (this.active) throw new SlideError("busy");
        const data = parts.find(p => p.content?.$case === "data")!.content;
        if (data?.$case !== "data") throw new SlideError("invalid-plan");
        this.active = true;
        try {
          const result = await this.generate(data.value, signal);
          if (signal?.aborted) throw new SlideError("deadline");
          return {
            messageId: randomUUID(), role: Role.ROLE_AGENT,
            contextId: message.contextId || randomUUID(), taskId: "",
            parts: [{ content: { $case: "data", value: result }, filename: "", mediaType: "application/json", metadata: undefined }],
            metadata: undefined, extensions: [], referenceTaskIds: [],
          };
        } finally { this.active = false; }
      } catch (error) {
        const safe = error instanceof SlideError ? error : new SlideError("render-failed");
        logFailure(safe.category, correlation, safe.providerHttpStatus);
        span.setStatus({ code: SpanStatusCode.ERROR });
        const options = { message: safe.message, metadata: { category: safe.category, correlation } };
        if (safe.category === "invalid-plan") throw new RequestMalformedError(options);
        if (safe.category === "busy") throw new UnsupportedOperationError(options);
        throw new InvalidAgentResponseError(options);
      } finally { span.end(); }
    });
  }
}
