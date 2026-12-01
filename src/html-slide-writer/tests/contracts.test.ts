import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import sharp from "sharp";
import { SlidePlanSchema, references, validatePlan, validateSpec, type SlidePlan } from "../contracts.js";
import { readAzureSettings, readPort } from "../settings.js";

function fixture(name = "native"): SlidePlan {
  return SlidePlanSchema.parse(JSON.parse(readFileSync(new URL(`../../examples/${name}.json`, import.meta.url), "utf8")));
}
test("all six canonical producer fixtures validate, including complete PNG/JPEG decode", async () => {
  for (const name of readdirSync(new URL("../../examples/", import.meta.url))) {
    const plan = await validatePlan(JSON.parse(readFileSync(new URL(`../../examples/${name}`, import.meta.url), "utf8")));
    validateSpec(plan, { schemaVersion: "1.0", layoutId: plan.layoutPlan.preferredLayout, theme: plan.theme, components: references(plan).map((r, i) => ({ id: `c${i}`, referenceId: r.id, slotId: `s${i + 1}`, emphasis: "normal" })) });
  }
});
test("invalid schemas, references, row shapes, chart semantics and graph endpoints fail explicitly", async () => {
  const mutations: Array<(p: SlidePlan) => void> = [
    p => { p.content[1].id = p.content[0].id; },
    p => { p.content[0].sourceIds = ["missing"]; },
    p => { p.datasets[0].rows[0].values.revenue = "not-a-number"; },
    p => { delete p.datasets[0].rows[0].values.revenue; },
    p => { p.datasets[0].rows[0].values.extra = 2; },
    p => { p.datasets[0].fields[1].id = p.datasets[0].fields[0].id; },
    p => { p.layoutPlan.allowedLayouts = []; },
  ];
  for (const mutate of mutations) { const p = fixture(); mutate(p); await assert.rejects(validatePlan(p), /Invalid slide plan/); }
  await assert.rejects(validatePlan({ ...fixture(), schemaVersion: "2.0" }));
  await assert.rejects(validatePlan({ ...fixture(), rawHtml: "<script/>" }));
  for (const number of [-1, 0, NaN, Infinity]) {
    const p = fixture("pie-donut");
    p.datasets[0].rows.forEach(r => { r.values.amount = number; });
    await assert.rejects(validatePlan(p));
  }
  const flow = fixture("flow");
  const v = flow.visualizations[0];
  if (v.type === "flow") v.edges[0].to = "missing";
  await assert.rejects(validatePlan(flow));
});
test("resource limits accept boundary rows and reject overflows and over-capacity layouts", async () => {
  const p = fixture("scatter");
  p.datasets[0].rows = Array.from({ length: 200 }, (_, i) => ({ id: `r${i}`, values: { time: i, cost: i } }));
  await validatePlan(p);
  p.datasets[0].rows.push({ id: "extra", values: { time: 1, cost: 1 } });
  await assert.rejects(validatePlan(p));
  const native = fixture();
  native.content = Array.from({ length: 6 }, (_, i) => ({ id: `text${i}`, kind: "text", title: "Text", text: "a", details: null, sourceIds: [] }));
  await validatePlan(native);
  native.content.push({ ...native.content[0], id: "overflow" });
  await assert.rejects(validatePlan(native));
  const prose = fixture();
  prose.content = [{ id: "body", kind: "text", title: "Body", text: "a".repeat(1200), details: null, sourceIds: [] }];
  await validatePlan(prose);
  if (prose.content[0].kind === "text") prose.content[0].text += "a";
  await assert.rejects(validatePlan(prose));
  const spec = { schemaVersion: "1.0", layoutId: "two-column", theme: "light", components: references(fixture()).map((r, i) => ({ id: `c${i}`, referenceId: r.id, slotId: `s${i + 1}`, emphasis: "normal" })) };
  assert.throws(() => validateSpec(fixture(), { ...spec, components: spec.components.slice(1) }));
  assert.throws(() => validateSpec(fixture(), { ...spec, theme: "dark" }));
  const crowdedHeader = fixture();
  crowdedHeader.storyline.title = "W".repeat(160);
  crowdedHeader.storyline.keyMessage = "W".repeat(240);
  assert.throws(() => validateSpec(crowdedHeader, spec), /layout capacity/);
  const metrics = fixture("scatter");
  metrics.content = [{ id: "metric", kind: "kpi", title: "Metric", value: 42, unit: null, definition: "Supplied", details: null, sourceIds: [] }];
  metrics.layoutPlan = { allowedLayouts: ["metrics-visual"], preferredLayout: "metrics-visual" };
  const metricSpec = { schemaVersion: "1.0", layoutId: "metrics-visual", theme: "light", components: [
    { id: "chart", referenceId: metrics.visualizations[0].id, slotId: "s1", emphasis: "normal" },
    { id: "metric", referenceId: "metric", slotId: "s2", emphasis: "normal" },
  ] };
  validateSpec(metrics, metricSpec);
  assert.throws(() => validateSpec(metrics, { ...metricSpec, components: metricSpec.components.map(c => ({ ...c, slotId: c.slotId === "s1" ? "s2" : "s1" })) }), /layout capacity/);
  const crowdedKpi = fixture("native");
  const kpi = crowdedKpi.content.find(c => c.kind === "kpi"); assert(kpi?.kind === "kpi");
  kpi.definition = "W".repeat(1000);
  assert.throws(() => validateSpec(crowdedKpi, spec), /layout capacity/);
});
test("dataset/table/chart/graph capacities accept bounded values and reject the next value", async () => {
  const datasets = fixture();
  datasets.datasets = Array.from({ length: 4 }, (_, i) => ({ ...datasets.datasets[0], id: i ? `d${i}` : datasets.datasets[0].id, sources: i ? [] : datasets.datasets[0].sources }));
  await validatePlan(datasets);
  datasets.datasets.push({ ...datasets.datasets[0], id: "overflow", sources: [] });
  await assert.rejects(validatePlan(datasets));
  const fields = fixture("scatter");
  for (let i = 2; i < 8; i++) {
    fields.datasets[0].fields.push({ id: `v${i}`, label: `Value ${i}`, type: "number", unit: null });
    fields.datasets[0].rows.forEach(r => { r.values[`v${i}`] = i; });
  }
  await validatePlan(fields);
  fields.datasets[0].fields.push({ id: "overflow", label: "Overflow", type: "number", unit: null });
  fields.datasets[0].rows.forEach(r => { r.values.overflow = 1; });
  await assert.rejects(validatePlan(fields));
  const table = fixture();
  const data = table.datasets[0];
  while (data.fields.length < 6) {
    const id = `v${data.fields.length}`;
    data.fields.push({ id, label: id, type: "number", unit: null });
    data.rows.forEach(r => { r.values[id] = 1; });
  }
  const block = table.content.find(c => c.kind === "table"); assert(block?.kind === "table");
  block.columns = data.fields.map(f => f.id);
  data.rows = Array.from({ length: 12 }, (_, i) => ({ ...data.rows[0], id: `r${i}` }));
  await validatePlan(table);
  data.rows.push({ ...data.rows[0], id: "extra" });
  await assert.rejects(validatePlan(table)); data.rows.pop();
  block.columns.push("extra");
  await assert.rejects(validatePlan(table));
  const pie = fixture("pie-donut");
  pie.datasets[0].rows = Array.from({ length: 20 }, (_, i) => ({ id: `r${i}`, values: { category: `Category ${i}`, amount: 1 } }));
  const category = pie.datasets[0].fields.find(f => f.type === "string")!.id;
  pie.datasets[0].rows.forEach((r, i) => { r.values = { [category]: `Category ${i}`, amount: 1 }; });
  await validatePlan(pie);
  pie.datasets[0].rows.push({ id: "extra", values: { [category]: "Extra", amount: 1 } });
  await assert.rejects(validatePlan(pie));
  const flow = fixture("flow");
  const graph = flow.visualizations[0]; assert(graph.type === "flow");
  graph.nodes = Array.from({ length: 12 }, (_, i) => ({ id: `n${i}`, label: `Node ${i}`, details: null }));
  graph.edges = Array.from({ length: 20 }, (_, i) => ({ id: `e${i}`, from: `n${i % 12}`, to: `n${(i + 1) % 12}`, label: "Next", details: null }));
  await validatePlan(flow);
  graph.edges.push({ ...graph.edges[0], id: "extra" });
  await assert.rejects(validatePlan(flow)); graph.edges.pop();
  graph.nodes.push({ ...graph.nodes[0], id: "extra" });
  await assert.rejects(validatePlan(flow));
});
test("raster bytes reject corruption after a valid header, wrong MIME/dimensions and large pixels", async () => {
  for (const mutate of [
    (p: SlidePlan) => { p.assets[0].base64 = Buffer.from(p.assets[0].base64, "base64").subarray(0, 60).toString("base64"); },
    (p: SlidePlan) => { p.assets[0].width = 9; },
    (p: SlidePlan) => { p.assets[0].mimeType = "image/jpeg"; },
    (p: SlidePlan) => { p.assets[0].base64 = "invalid"; },
  ]) { const p = fixture("images"); mutate(p); await assert.rejects(validatePlan(p)); }
  const p = fixture("images");
  p.assets[0].base64 = (await sharp({ create: { width: 4000, height: 2100, channels: 3, background: "blue" } }).png().toBuffer()).toString("base64");
  p.assets[0].width = 4000; p.assets[0].height = 2100;
  await assert.rejects(validatePlan(p));
});
test("configuration is lazy, explicit, bounded and never prints credentials", () => {
  assert.throws(() => readAzureSettings({ AZURE_OPENAI_API_KEY: "sensitive" }), e => e instanceof Error && !e.message.includes("sensitive"));
  const env = { AZURE_OPENAI_ENDPOINT: "https://example.openai.azure.com", AZURE_OPENAI_API_KEY: "synthetic", AZURE_OPENAI_DEPLOYMENT: "deployment", AZURE_OPENAI_TIMEOUT: "0.5" };
  assert.equal(readAzureSettings(env).timeoutMs, 500);
  assert.equal(readAzureSettings(env).apiVersion, "2024-10-21");
  assert.equal(readAzureSettings({ ...env, AZURE_OPENAI_API_VERSION: "custom" }).apiVersion, "custom");
  for (const timeout of ["0", "-1", "601", "NaN", ""]) assert.throws(() => readAzureSettings({ ...env, AZURE_OPENAI_TIMEOUT: timeout }));
  for (const port of ["0", "65536", "abc", "1.5"]) assert.throws(() => readPort(port));
  assert.equal(readPort("65535"), 65535);
});
