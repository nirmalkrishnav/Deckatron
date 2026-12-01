import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { references, validatePlan, RenderSpecSchema } from "../contracts.js";
import { renderSlide } from "../render.js";

test("all component families render complete documents with embedded runtime, CSP and factual values", async () => {
  for (const file of readdirSync(new URL("../../examples/", import.meta.url))) {
    const p = await validatePlan(JSON.parse(readFileSync(new URL(`../../examples/${file}`, import.meta.url), "utf8")));
    const s = RenderSpecSchema.parse({ schemaVersion: "1.0", layoutId: p.layoutPlan.preferredLayout, theme: p.theme, components: references(p).map((r, i) => ({ id: `c${i}`, referenceId: r.id, slotId: `s${i + 1}`, emphasis: "normal" })) });
    const output = renderSlide(p, s);
    assert(output.html.startsWith("<!doctype html>"));
    assert(output.html.includes("Content-Security-Policy"));
    assert(!output.html.includes("'unsafe-eval'"));
    assert(!output.html.includes("'unsafe-inline'"));
    assert(output.html.includes(p.storyline.title));
    assert(output.html.includes("Reset selections"));
    assert.equal(output.runtimeVersions.echarts, "6.1.0");
    assert(Buffer.byteLength(output.html) < 8 * 1024 * 1024);
    if (file === "native.json") assert(output.html.includes("USD million"));
    if (file === "images.json") for (const asset of p.assets) {
      assert.equal(output.resourceDigests[`image:${asset.id}`], createHash("sha256").update(Buffer.from(asset.base64, "base64")).digest("hex"));
    }
  }
});
test("planner raw-text and markup delimiters stay inert in HTML and embedded chart data", async () => {
  const raw = JSON.parse(readFileSync(new URL("../../examples/bar-line.json", import.meta.url), "utf8"));
  const attack = "</script><script>window.injected=1</script><img src=x>";
  raw.datasets[0].rows[0].values.period = attack;
  raw.storyline.title = "</style><img src=x onerror=alert(1)>";
  const p = await validatePlan(raw);
  const s = RenderSpecSchema.parse({ schemaVersion: "1.0", layoutId: "two-column", theme: "light", components: references(p).map((r, i) => ({ id: `c${i}`, referenceId: r.id, slotId: `s${i + 1}`, emphasis: "normal" })) });
  const output = renderSlide(p, s);
  assert(!output.html.includes(attack));
  assert(output.html.includes("\\u003c/script\\u003e"));
  assert(output.html.includes("&lt;/style&gt;"));
});
