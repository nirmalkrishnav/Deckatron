import { createHash } from "node:crypto";
import { MAX_BODY_BYTES, MAX_HTML_BYTES, SlideError, feasibleLayouts, validatePlan, validateSpec, type SlidePlan, type RenderSpec } from "./contracts.js";
import { createAzureProvider, type SelectionProvider } from "./provider.js";

/** Trusted renderer output. The HTML has no runtime dependency on the writer's file system. */
export interface RenderedSlide {
  html: string;
  runtimeVersions: Record<string, string>;
  resourceDigests: Record<string, string>;
  interactions: string[];
}
/** A renderer consumes already validated facts/references and either returns complete HTML or fails. */
export type Renderer = (plan: SlidePlan, spec: RenderSpec) => RenderedSlide | Promise<RenderedSlide>;
export type ValidationStatus = "passed" | "failed" | "not-run";
/** Successful wire output; failures are protocol errors, never this shape with empty HTML. */
export interface SlideResult {
  schemaVersion: "1.0"; requestId: string; slideId: string; status: "succeeded";
  document: { mediaType: "text/html"; html: string };
  metadata: {
    versions: { generator: string; schema: string; catalog: string; prompt: string; runtime: Record<string, string> };
    deployment: string; reportedModel: string | null; providerRequestId: string | null;
    tokenUsage: { input: number; output: number; total: number } | null;
    startedAt: string; finishedAt: string; durationMs: number;
    digests: { input: string; output: string; resources: Record<string, string> };
    layoutId: string; componentIds: string[]; supportedInteractions: string[]; emittedInteractions: string[];
    warnings: Array<{ code: string; message: string }>;
    validation: { input: ValidationStatus; selection: ValidationStatus; packaging: ValidationStatus; browser: ValidationStatus };
  };
}
export const SUPPORTED_INTERACTIONS = ["select", "details", "legend-toggle", "image-inspect", "reset"];

/** Canonical JSON sorts object keys lexically, preserves array order and rejects non-JSON values. */
export function canonicalJSON(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJSON).join(",")}]`;
  if (typeof value === "object" && value !== null) return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJSON(Reflect.get(value, key))}`).join(",")}}`;
  throw new SlideError("invalid-plan");
}
/** SHA-256 identifies UTF-8 bytes only; it is not an authenticity signature. */
export function digest(value: string): string { return createHash("sha256").update(value, "utf8").digest("hex"); }

/** Creates a bounded one-call pipeline; abort/deadline never yields successful output. No files are written. */
export function createGenerator(options: { renderer: Renderer; provider?: SelectionProvider; timeoutMs?: number }) {
  const provider = options.provider ?? createAzureProvider();
  return async (input: unknown, externalSignal?: AbortSignal): Promise<SlideResult> => {
    const timeoutMs = options.timeoutMs ?? Number(process.env.AZURE_OPENAI_TIMEOUT ?? 60) * 1000;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 600000) throw new SlideError("configuration");
    const start = performance.now();
    const startedAt = new Date().toISOString();
    const controller = new AbortController();
    const abort = () => controller.abort();
    externalSignal?.addEventListener("abort", abort, { once: true });
    if (externalSignal?.aborted) abort();
    const timer = setTimeout(abort, timeoutMs);
    const signal = controller.signal;
    const remaining = () => {
      const value = timeoutMs - (performance.now() - start);
      if (signal.aborted || value <= 0) throw new SlideError("deadline");
      return Math.max(1, Math.floor(value));
    };
    let rejectAbort: (() => void) | undefined;
    const stopped = new Promise<never>((_, reject) => {
      rejectAbort = () => reject(new SlideError("deadline"));
      signal.addEventListener("abort", rejectAbort, { once: true });
    });
    try {
      remaining();
      if (Buffer.byteLength(canonicalJSON(input)) > MAX_BODY_BYTES) throw new SlideError("invalid-plan");
      const work = async () => {
        const plan = await validatePlan(input);
        if (!feasibleLayouts(plan).length) throw new SlideError("invalid-plan");
        const selection = await provider.select(plan, signal, remaining());
        remaining();
        const spec = validateSpec(plan, selection.spec);
        let rendered: RenderedSlide;
        try { rendered = await options.renderer(plan, spec); }
        catch (error) { if (error instanceof SlideError) throw error; throw new SlideError("render-failed"); }
        remaining();
        if (Buffer.byteLength(rendered.html, "utf8") > MAX_HTML_BYTES) throw new SlideError("output-too-large");
        return {
          schemaVersion: "1.0", requestId: plan.requestId, slideId: plan.slideId, status: "succeeded",
          document: { mediaType: "text/html", html: rendered.html },
          metadata: {
            versions: { generator: "0.1.0", schema: "1.0", catalog: "1", prompt: "1", runtime: rendered.runtimeVersions },
            deployment: selection.deployment, reportedModel: selection.model,
            providerRequestId: selection.providerRequestId, tokenUsage: selection.tokenUsage,
            startedAt, finishedAt: new Date().toISOString(), durationMs: performance.now() - start,
            digests: { input: digest(canonicalJSON(plan)), output: digest(rendered.html), resources: rendered.resourceDigests },
            layoutId: spec.layoutId, componentIds: spec.components.map(c => c.id),
            supportedInteractions: SUPPORTED_INTERACTIONS, emittedInteractions: rendered.interactions,
            warnings: [], validation: { input: "passed", selection: "passed", packaging: "passed", browser: "not-run" },
          },
        } satisfies SlideResult;
      };
      return await Promise.race([work(), stopped]);
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", abort);
      if (rejectAbort) signal.removeEventListener("abort", rejectAbort);
    }
  };
}
