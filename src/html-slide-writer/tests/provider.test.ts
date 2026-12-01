import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SlidePlanSchema, feasibleLayouts, references } from "../contracts.js";
import { canonicalJSON, createGenerator, digest, type Renderer } from "../generator.js";
import { createAzureProvider, type SelectionProvider } from "../provider.js";

const plan = SlidePlanSchema.parse(JSON.parse(readFileSync(new URL("../../examples/scatter.json", import.meta.url), "utf8")));
const spec = { schemaVersion: "1.0", layoutId: "title-body", theme: "light", components: references(plan).map((r, i) => ({ id: `c${i}`, referenceId: r.id, slotId: `s${i + 1}`, emphasis: "normal" })) };
const facts = { deployment: "synthetic", model: null, providerRequestId: null, tokenUsage: null };
const renderer: Renderer = () => ({ html: "<!doctype html><html></html>", runtimeVersions: {}, resourceDigests: {}, interactions: [] });
test("one injected selection produces exact successful metadata and byte digests", async () => {
  let calls = 0;
  const provider: SelectionProvider = { async select(input, signal, timeout) { calls++; assert.equal(input.slideId, plan.slideId); assert(!signal.aborted); assert(timeout <= 60000); return { ...facts, spec }; } };
  const result = await createGenerator({ renderer, provider })(plan);
  assert.equal(calls, 1);
  assert.deepEqual(Object.keys(result).sort(), ["document", "metadata", "requestId", "schemaVersion", "slideId", "status"]);
  assert.equal(result.metadata.tokenUsage, null);
  assert.equal(result.metadata.validation.browser, "not-run");
  assert.equal(result.metadata.digests.input, digest(canonicalJSON(plan)));
  assert.equal(result.metadata.digests.output, digest(result.document.html));
  assert.equal(canonicalJSON({ b: 2, a: 1 }), canonicalJSON({ a: 1, b: 2 }));
});
test("infeasible plans fail before selection while feasible layout and slot alternatives remain available", async () => {
  for (const mutate of [
    (p: typeof plan) => {
      p.visualizations = [];
      p.content = Array.from({ length: 6 }, (_, i) => ({ id: `text${i}`, kind: "text", title: "Text", text: "Short", details: null, sourceIds: [] }));
    },
    (p: typeof plan) => {
      p.storyline.title = "W".repeat(160); p.storyline.keyMessage = "W".repeat(240);
    },
    (p: typeof plan) => {
      p.visualizations = [];
      p.content = [{ id: "text", kind: "text", title: "Text", text: "W".repeat(1200), details: null, sourceIds: [] }];
    },
    (p: typeof plan) => {
      p.layoutPlan = { allowedLayouts: ["metrics-visual"], preferredLayout: "metrics-visual" };
      p.visualizations.push({ ...p.visualizations[0], id: "second-chart" });
    },
  ]) {
    const invalid = structuredClone(plan); mutate(invalid);
    let calls = 0;
    await assert.rejects(createGenerator({ renderer, provider: { async select() { calls++; throw new Error("Must not select"); } } })(invalid),
      e => e instanceof Error && "category" in e && e.category === "invalid-plan");
    assert.equal(calls, 0);
  }
  const alternatives = structuredClone(plan);
  alternatives.content = [{ id: "metric", kind: "kpi", title: "Metric", value: 42, unit: null, definition: "Supplied", details: null, sourceIds: [] }];
  alternatives.layoutPlan = { allowedLayouts: ["metrics-visual", "two-column"], preferredLayout: "metrics-visual" };
  for (const layoutId of alternatives.layoutPlan.allowedLayouts) {
    let calls = 0;
    await createGenerator({ renderer, provider: { async select() {
      calls++;
      return { ...facts, spec: { schemaVersion: "1.0", layoutId, theme: "light", components: [
        { id: "visual", referenceId: alternatives.visualizations[0].id, slotId: "s1", emphasis: "normal" },
        { id: "metric", referenceId: "metric", slotId: "s2", emphasis: "normal" },
      ] } };
    } } })(alternatives);
    assert.equal(calls, 1);
  }
  const flexible = structuredClone(plan);
  flexible.visualizations = [];
  flexible.content = Array.from({ length: 6 }, (_, i) => ({ id: `text${i}`, kind: "text", title: "Text", text: "Short", details: null, sourceIds: [] }));
  flexible.layoutPlan = { allowedLayouts: ["title-body", "two-column"], preferredLayout: "title-body" };
  assert.deepEqual(feasibleLayouts(flexible), ["two-column"]);
  let calls = 0;
  await createGenerator({ renderer, provider: { async select() {
    calls++;
    return { ...facts, spec: { ...spec, layoutId: "two-column", components: references(flexible).map((r, i) =>
      ({ id: `c${i}`, referenceId: r.id, slotId: `s${i + 1}`, emphasis: "normal" })) } };
  } } })(flexible);
  assert.equal(calls, 1);
});
test("invalid selections, renderer exceptions and oversized HTML are failures, never fallback success", async () => {
  for (const invalid of [null, { ...spec, theme: "dark" }, { ...spec, components: [] }, { ...spec, script: "evil" }]) {
    await assert.rejects(createGenerator({ renderer, provider: { async select() { return { ...facts, spec: invalid }; } } })(plan));
  }
  const provider: SelectionProvider = { async select() { return { ...facts, spec }; } };
  const boundary = await createGenerator({ provider, renderer: () => ({ html: "a".repeat(8 * 1024 * 1024), runtimeVersions: {}, resourceDigests: {}, interactions: [] }) })(plan);
  assert.equal(Buffer.byteLength(boundary.document.html), 8 * 1024 * 1024);
  await assert.rejects(createGenerator({ provider, renderer() { throw new Error("private provider text"); } })(plan), e => e instanceof Error && !e.message.includes("private"));
  await assert.rejects(createGenerator({ provider, renderer: () => ({ html: "a".repeat(8 * 1024 * 1024 + 1), runtimeVersions: {}, resourceDigests: {}, interactions: [] }) })(plan), /output limit/);
});
test("deadline and external abort reject even a non-cooperating injected provider", async () => {
  const provider: SelectionProvider = { select: () => new Promise(() => {}) };
  await assert.rejects(createGenerator({ renderer, provider, timeoutMs: 20 })(plan), /deadline/);
  const controller = new AbortController();
  const pending = createGenerator({ renderer, provider })(plan, controller.signal);
  controller.abort();
  await assert.rejects(pending, /deadline/);
  await assert.rejects(createGenerator({ renderer, provider })(plan, controller.signal), /deadline/);
});
test("the lazy Azure adapter rejects absent configuration without sending a request", async () => {
  await assert.rejects(createAzureProvider({}).select(plan, new AbortController().signal, 1000), /configuration/);
});
test("Foundry v1 and dated Azure endpoints use their own request URLs and an Azure-compatible schema", async () => {
  const unsupported = new Set(["const", "minLength", "maxLength", "pattern", "minItems", "maxItems"]);
  const assertSupported = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(assertSupported);
    else if (typeof value === "object" && value !== null) for (const [key, child] of Object.entries(value)) {
      assert(!unsupported.has(key), `Unsupported Azure schema keyword: ${key}`);
      assertSupported(child);
    }
  };
  for (const endpoint of [
    "https://synthetic.services.ai.azure.com/openai/v1",
    "https://synthetic.services.ai.azure.com/openai/v1/",
    "https://synthetic.openai.azure.com",
  ]) {
    let calls = 0;
    const v1 = endpoint.includes("/openai/v1");
    const provider = createAzureProvider({
      AZURE_OPENAI_ENDPOINT: endpoint, AZURE_OPENAI_API_KEY: "synthetic", AZURE_OPENAI_DEPLOYMENT: "synthetic",
    }, { fetch: async (input, init) => {
      calls++;
      const url = new URL(String(input));
      assert.equal(url.pathname, v1 ? "/openai/v1/chat/completions" : "/openai/deployments/synthetic/chat/completions");
      assert.equal(url.searchParams.get("api-version"), v1 ? null : "2024-10-21");
      const headers = new Headers(init?.headers);
      assert.equal(headers.get(v1 ? "authorization" : "api-key"), v1 ? "Bearer synthetic" : "synthetic");
      const sent = JSON.parse(String(init?.body));
      assert.equal(sent.model, "synthetic");
      assert.equal(sent.response_format.json_schema.strict, true);
      assertSupported(sent.response_format.json_schema.schema);
      return new Response(JSON.stringify({
        id: "completion", object: "chat.completion", created: 1, model: "reported-model",
        choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(spec), refusal: null } }],
      }), { headers: { "content-type": "application/json" } });
    } });
    assert.deepEqual((await provider.select(plan, new AbortController().signal, 1000)).spec, spec);
    assert.equal(calls, 1);
  }
});
test("Azure SDK parsing reports actual facts and safely rejects refusal/malformed/provider responses without retries", async () => {
  const env = { AZURE_OPENAI_ENDPOINT: "https://synthetic.openai.azure.com", AZURE_OPENAI_API_KEY: "synthetic", AZURE_OPENAI_DEPLOYMENT: "synthetic" };
  const completion = (content: string | null, refusal: string | null = null) => ({
    id: "completion", object: "chat.completion", created: 1, model: "reported-model",
    choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content, refusal } }],
    usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
  });
  for (const scenario of [
    { body: completion(JSON.stringify(spec)), status: 200, category: null },
    { body: completion(null, "private refusal"), status: 200, category: "provider-output-invalid" },
    { body: completion("{private malformed"), status: 200, category: "provider-output-invalid" },
    { body: completion(JSON.stringify({ ...spec, rawCode: "private" })), status: 200, category: "provider-output-invalid" },
    { body: completion(JSON.stringify({ ...spec, components: [] })), status: 200, category: "provider-output-invalid" },
    { body: completion(JSON.stringify({ ...spec, components: [{ ...spec.components[0], id: "invalid id" }] })), status: 200, category: "provider-output-invalid" },
    { body: completion(JSON.stringify({ ...spec, components: [{ ...spec.components[0], referenceId: "a".repeat(129) }] })), status: 200, category: "provider-output-invalid" },
    { body: completion(JSON.stringify({ ...spec, components: Array.from({ length: 7 }, () => spec.components[0]) })), status: 200, category: "provider-output-invalid" },
    { body: { error: { message: "private authentication error" } }, status: 401, category: "provider-unavailable" },
    { body: { error: { message: "private deployment error" } }, status: 404, category: "provider-unavailable" },
    { body: { error: { message: "private schema error" } }, status: 400, category: "provider-unavailable" },
    { body: { error: { message: "private provider error" } }, status: 500, category: "provider-unavailable" },
  ]) {
    let calls = 0;
    const provider = createAzureProvider(env, { fetch: async (_url, init) => {
      calls++;
      const sent = JSON.parse(String(init?.body));
      assert.equal(sent.model, "synthetic");
      assert(!JSON.stringify(sent.messages).includes("80"));
      assert.equal(sent.response_format.type, "json_schema");
      return new Response(JSON.stringify(scenario.body), { status: scenario.status, headers: { "content-type": "application/json", "x-request-id": "reported-request" } });
    } });
    if (scenario.category) {
      await assert.rejects(provider.select(plan, new AbortController().signal, 1000), e =>
        e instanceof Error && "category" in e && e.category === scenario.category && !e.message.includes("private") &&
        (scenario.status < 400 || "providerHttpStatus" in e && e.providerHttpStatus === scenario.status));
    } else {
      const selected = await provider.select(plan, new AbortController().signal, 1000);
      assert.equal(selected.model, "reported-model"); assert.equal(selected.providerRequestId, "reported-request");
      assert.deepEqual(selected.tokenUsage, { input: 10, output: 20, total: 30 });
    }
    assert.equal(calls, 1);
  }
});
