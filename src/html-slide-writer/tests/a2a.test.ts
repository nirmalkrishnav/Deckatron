import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { createApp } from "../app.js";
import { references, validatePlan, SlideError } from "../contracts.js";
import { createGenerator } from "../generator.js";
import { renderSlide } from "../render.js";
import type { Generate } from "../executor.js";

const plan = JSON.parse(readFileSync(new URL("../../examples/scatter.json", import.meta.url), "utf8"));
const generate = createGenerator({ renderer: renderSlide, provider: { async select(p) { return { spec: { schemaVersion: "1.0", layoutId: "title-body", theme: p.theme, components: references(p).map((r, i) => ({ id: `c${i}`, referenceId: r.id, slotId: `s${i + 1}`, emphasis: "normal" })) }, deployment: "synthetic", model: null, providerRequestId: null, tokenUsage: null }; } } });
async function withApp(generator: Generate, run: (origin: string) => Promise<void>, shutdownSignal?: AbortSignal) {
  const server = createServer();
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert(address && typeof address !== "string");
  const origin = `http://127.0.0.1:${address.port}`;
  server.on("request", createApp(address.port, { generate: generator, shutdownSignal }));
  try { await run(origin); } finally { server.closeAllConnections(); await new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve())); }
}
async function rpc(origin: string, method = "SendMessage", params: unknown = { message: { messageId: "input", contextId: "original", role: "ROLE_USER", parts: [{ data: plan }] } }) {
  const response = await fetch(origin, { method: "POST", headers: { "Content-Type": "application/json", "A2A-Version": "1.0" }, body: JSON.stringify({ jsonrpc: "2.0", id: "call", method, params }), signal: AbortSignal.timeout(10000) });
  const result: unknown = await response.json();
  assert(result && typeof result === "object");
  return { response, result };
}
function object(value: unknown): Record<string, unknown> { assert(value && typeof value === "object" && !Array.isArray(value)); return value as Record<string, unknown>; }
test("health, discovery and native A2A data-only result preserve context with real generated HTML", async () => {
  await withApp(generate, async origin => {
    assert.equal(await (await fetch(`${origin}/ping`)).text(), "pong");
    const card = object(await (await fetch(`${origin}/.well-known/agent-card.json`)).json());
    assert.equal(object((card.supportedInterfaces as unknown[])[0]).url, `${origin}/`);
    const { result } = await rpc(origin);
    assert.equal(object(result).error, undefined);
    const message = object(object(object(result).result).message);
    assert.equal(message.role, "ROLE_AGENT"); assert.equal(message.contextId, "original");
    const data = object(object((message.parts as unknown[])[0]).data);
    assert.equal((message.parts as unknown[]).length, 1);
    assert.equal(data.requestId, plan.requestId); assert.equal(data.slideId, plan.slideId);
    assert.equal(data.status, "succeeded");
    assert(String(object(data.document).html).startsWith("<!doctype html>"));
    assert.equal(object(object(data.metadata).validation).browser, "not-run");
  });
});
test("malformed roles/parts/plans and unsupported capabilities never become failed tasks", async () => {
  await withApp(generate, async origin => {
    for (const message of [
      { role: "ROLE_AGENT", parts: [{ data: plan }] },
      { role: "ROLE_USER", parts: [{ text: "instructions only" }] },
      { role: "ROLE_USER", parts: [{ data: plan }, { data: plan }] },
      { role: "ROLE_USER", parts: [{ data: plan }, { url: "http://127.0.0.1:1" }] },
      { role: "ROLE_USER", parts: [{ data: { ...plan, schemaVersion: "wrong" } }] },
      { role: "ROLE_USER", parts: [{ data: plan }], taskId: "unsupported" },
    ]) {
      const { result } = await rpc(origin, "SendMessage", { message: { ...message, messageId: "invalid" } });
      assert.equal(object(result).result, undefined);
      assert.equal(object(object(result).error).code, -32602);
    }
    assert.equal(object(object((await rpc(origin, "SendMessage", {})).result).error).code, -32602);
    for (const method of ["SendStreamingMessage", "GetTask", "CancelTask", "ListTasks", "CreateTaskPushNotificationConfig", "GetTaskPushNotificationConfig", "ListTaskPushNotificationConfigs", "DeleteTaskPushNotificationConfig", "SubscribeToTask"]) {
      const { result } = await rpc(origin, method, { id: "none", name: "tasks/none", taskId: "none", message: { messageId: "m", role: "ROLE_USER", parts: [{ data: plan }] } });
      assert(object(result).error, method);
      assert.equal(object(result).result, undefined);
    }
    const { result } = await rpc(origin, "SendMessage", { message: { messageId: "m", role: "ROLE_USER", parts: [{ data: plan }] }, configuration: { returnImmediately: true } });
    assert(object(result).error);
    const malformed = await fetch(origin, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{private input", signal: AbortSignal.timeout(5000) });
    assert.equal(malformed.status, 400); assert(!(await malformed.text()).includes("private input"));
    const huge = await fetch(origin, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: "a".repeat(5 * 1024 * 1024) }), signal: AbortSignal.timeout(5000) });
    assert.equal(huge.status, 413);
    const envelope = { jsonrpc: "2.0", id: "boundary", method: "SendMessage", params: { message: { role: "ROLE_USER", messageId: "m", parts: [{ data: plan }, { text: "" }] } } };
    const overhead = Buffer.byteLength(JSON.stringify(envelope));
    envelope.params.message.parts[1].text = "a".repeat(5 * 1024 * 1024 - overhead);
    for (const extra of ["", "a"]) {
      const body = JSON.stringify(envelope);
      const response = await fetch(origin, { method: "POST", headers: { "Content-Type": "application/json", "A2A-Version": "1.0" }, body, signal: AbortSignal.timeout(10000) });
      assert.equal(response.status, extra ? 413 : 200);
      if (!extra) assert(object(await response.json()).result);
      envelope.params.message.parts[1].text += "a";
    }
  });
});
test("busy/failure paths release the active slot and sanitize unexpected exception contents", async t => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  let entered!: () => void;
  const started = new Promise<void>(resolve => { entered = resolve; });
  let calls = 0;
  await withApp(async (input, signal) => {
    calls++; entered();
    if (calls === 1) await held;
    if (calls === 3) throw new Error("private transcript and credentials");
    return generate(input, signal);
  }, async origin => {
    const first = rpc(origin); await started;
    const busy = await rpc(origin);
    assert(object(busy.result).error);
    release(); assert(object((await first).result).result);
    assert(object((await rpc(origin)).result).result);
    const failure = await rpc(origin);
    assert(object(failure.result).error);
    assert(!JSON.stringify(failure.result).includes("private"));
    assert(object((await rpc(origin)).result).result);
  });
  const log = t.mock.method(console, "error", () => {});
  await withApp(async () => { throw new SlideError("provider-unavailable", 404); }, async origin => {
    const { result } = await rpc(origin);
    assert.equal(object(object(result).error).code, -32006);
    assert(!JSON.stringify(result).includes("http.response.status_code"));
    assert(!JSON.stringify(result).includes("providerHttpStatus"));
  });
  assert.equal(log.mock.calls.length, 1);
  const entry = object(JSON.parse(String(log.mock.calls[0].arguments[0])));
  assert.equal(object(entry.attributes)["http.response.status_code"], 404);
  assert.equal(object(entry.attributes)["error.type"], "provider-unavailable");
});
test("disconnect/shutdown reach generation and root dotenv loading honors environment precedence", async () => {
  for (const mode of ["disconnect", "shutdown"]) {
    let entered!: () => void, cancelled!: () => void;
    const started = new Promise<void>(resolve => { entered = resolve; });
    const aborted = new Promise<void>(resolve => { cancelled = resolve; });
    const shutdown = new AbortController();
    await withApp(async (_input, signal) => {
      assert(signal);
      entered();
      await new Promise<void>(resolve => {
        const abort = () => { cancelled(); resolve(); };
        if (signal.aborted) abort(); else signal.addEventListener("abort", abort, { once: true });
      });
      throw new SlideError("deadline");
    }, async origin => {
      const controller = new AbortController();
      const pending = fetch(origin, { method: "POST", headers: { "Content-Type": "application/json", "A2A-Version": "1.0" }, body: JSON.stringify({ jsonrpc: "2.0", id: "abort", method: "SendMessage", params: { message: { messageId: "m", role: "ROLE_USER", parts: [{ data: plan }] } } }), signal: controller.signal });
      const outcome = pending.then(response => response.json(), error => error);
      await started;
      if (mode === "disconnect") controller.abort(); else shutdown.abort();
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const missingAbort = new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error("Cancellation did not reach generation.")), 3000); });
      try { await Promise.race([aborted, missingAbort]); } finally { clearTimeout(timeout); }
      const result = await outcome;
      if (mode === "disconnect") assert(result instanceof Error);
      else assert.equal(object(object(result).error).code, -32006);
    }, shutdown.signal);
  }
  const dir = mkdtempSync(join(tmpdir(), "writer-env-"));
  try {
    const pkg = join(dir, "src", "html-slide-writer"); mkdirSync(pkg, { recursive: true });
    writeFileSync(join(dir, ".env"), "HTML_SLIDE_WRITER_PORT=0\n");
    const script = fileURLToPath(new URL("../server.js", import.meta.url));
    const env = { ...process.env }; delete env.HTML_SLIDE_WRITER_PORT;
    const result = spawnSync(process.execPath, ["--env-file-if-exists=..\\..\\.env", script], { cwd: pkg, env, encoding: "utf8", timeout: 5000 });
    assert.equal(result.status, 1);
    assert(result.stderr.includes("Invalid HTML_SLIDE_WRITER_PORT"));
    assert(!result.stdout.includes("listening"));
    const settings = new URL("../settings.js", import.meta.url).href;
    const override = spawnSync(process.execPath, ["--env-file-if-exists=..\\..\\.env", "--input-type=module", "--eval", `import { readPort } from ${JSON.stringify(settings)}; console.log(readPort());`], {
      cwd: pkg, env: { ...env, HTML_SLIDE_WRITER_PORT: "8123" }, encoding: "utf8", timeout: 5000,
    });
    assert.equal(override.status, 0); assert.equal(override.stdout.trim(), "8123");
    await validatePlan(plan);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
