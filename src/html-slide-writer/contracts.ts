import { z } from "zod";
import sharp from "sharp";

export const MAX_BODY_BYTES = 5 * 1024 * 1024;
export const MAX_HTML_BYTES = 8 * 1024 * 1024;
const id = z.string().trim().min(1).max(128).regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/);
const label = z.string().min(1).max(80);
const detail = z.string().max(1000);
const source = z.strictObject({ id, label: detail });
const sourceIds = z.array(id).max(32);
const common = { id, title: label, details: detail.nullable(), sourceIds };
const field = z.strictObject({ id, label, type: z.enum(["string", "number"]), unit: label.nullable() });
const dataset = z.strictObject({
  id, fields: z.array(field).min(1).max(8),
  rows: z.array(z.strictObject({ id, values: z.record(z.string(), z.union([z.string().max(1000), z.number().finite()])) })).min(1).max(200),
  sources: z.array(source).max(32),
});
const content = z.discriminatedUnion("kind", [
  z.strictObject({ ...common, kind: z.literal("text"), text: z.string().min(1).max(1200) }),
  z.strictObject({ ...common, kind: z.literal("bullets"), items: z.array(z.string().min(1).max(1200)).min(1).max(12) }),
  z.strictObject({ ...common, kind: z.literal("kpi"), value: z.union([detail, z.number().finite()]), unit: label.nullable(), definition: detail }),
  z.strictObject({ ...common, kind: z.literal("table"), datasetId: id, columns: z.array(id).min(1).max(6) }),
  z.strictObject({ ...common, kind: z.literal("image"), assetId: id, fit: z.enum(["contain", "cover"]) }),
]);
const chartCommon = { id, title: label, description: detail, datasetId: id, sourceIds };
const categoryBindings = z.strictObject({ category: id, values: z.array(id).min(1).max(7) });
const pieBindings = z.strictObject({ category: id, value: id });
const node = z.strictObject({ id, label, details: detail.nullable() });
const visualization = z.discriminatedUnion("type", [
  z.strictObject({ ...chartCommon, type: z.literal("bar"), bindings: categoryBindings }),
  z.strictObject({ ...chartCommon, type: z.literal("line"), bindings: categoryBindings }),
  z.strictObject({ ...chartCommon, type: z.literal("pie"), bindings: pieBindings }),
  z.strictObject({ ...chartCommon, type: z.literal("donut"), bindings: pieBindings }),
  z.strictObject({ ...chartCommon, type: z.literal("scatter"), bindings: z.strictObject({ x: id, y: id }) }),
  z.strictObject({
    id, type: z.literal("flow"), title: label, description: detail, sourceIds,
    nodes: z.array(node).min(1).max(12),
    edges: z.array(z.strictObject({ id, from: id, to: id, label: label, details: detail.nullable() })).max(20),
  }),
]);
export const LayoutIdSchema = z.enum(["title-body", "two-column", "metrics-visual"]);
export const ThemeSchema = z.enum(["light", "dark"]);

/** Strict v1 wire schema. Semantic/reference and full raster checks are performed by validatePlan. */
export const SlidePlanSchema = z.strictObject({
  schemaVersion: z.literal("1.0"), requestId: id, slideId: id,
  storyline: z.strictObject({ title: z.string().min(1).max(160), purpose: z.string().max(500), keyMessage: z.string().max(240) }),
  canvas: z.strictObject({ width: z.literal(1280), height: z.literal(720) }),
  theme: ThemeSchema,
  layoutPlan: z.strictObject({ allowedLayouts: z.array(LayoutIdSchema).min(1).max(3), preferredLayout: LayoutIdSchema.nullable() }),
  content: z.array(content).max(6), datasets: z.array(dataset).max(4),
  visualizations: z.array(visualization).max(6),
  assets: z.array(z.strictObject({
    id, mimeType: z.enum(["image/png", "image/jpeg"]), base64: z.string().min(4).max(1398104),
    width: z.number().int().min(1).max(4096), height: z.number().int().min(1).max(4096),
    alt: detail.min(1), caption: detail.nullable(), sources: z.array(source).max(32),
  })).max(2),
});

/** Caller-owned facts for one slide; no executable code, external assets or library options. */
export type SlidePlan = z.infer<typeof SlidePlanSchema>;
export type Dataset = SlidePlan["datasets"][number];
export type Visualization = SlidePlan["visualizations"][number];
export type Chart = Exclude<Visualization, { type: "flow" }>;
export type ComponentReference = SlidePlan["content"][number] | Visualization;

/** Model-facing object schema deliberately contains only presentation choices and references. */
export const RenderSpecSchema = z.strictObject({
  schemaVersion: z.literal("1.0"), layoutId: LayoutIdSchema, theme: ThemeSchema,
  components: z.array(z.strictObject({
    id, referenceId: id, slotId: z.enum(["s1", "s2", "s3", "s4", "s5", "s6"]),
    emphasis: z.enum(["normal", "strong"]),
  })).min(1).max(6),
});
export type RenderSpec = z.infer<typeof RenderSpecSchema>;
export type FailureCategory = "invalid-plan" | "configuration" | "provider-unavailable" | "provider-output-invalid" | "deadline" | "render-failed" | "output-too-large" | "busy";
const messages: Record<FailureCategory, string> = {
  "invalid-plan": "Invalid slide plan or layout capacity.",
  configuration: "Azure generation configuration is missing or invalid.",
  "provider-unavailable": "Slide selection provider is unavailable.",
  "provider-output-invalid": "Provider did not return a valid component selection.",
  deadline: "Slide generation was aborted or exceeded its deadline.",
  "render-failed": "Slide rendering failed.",
  "output-too-large": "Generated HTML exceeds the output limit.",
  busy: "The writer already has an active generation.",
};

/** Safe fixed public error; only upstream HTTP status is retained, never exception/input text. */
export class SlideError extends Error {
  constructor(public readonly category: FailureCategory, public readonly providerHttpStatus?: number) { super(messages[category]); }
}

/** Returns the ordered required references without mutating caller data. */
export function references(plan: SlidePlan): ComponentReference[] {
  return [...plan.content, ...plan.visualizations];
}

function requireValid(condition: unknown): asserts condition {
  if (!condition) throw new SlideError("invalid-plan");
}
function unique(values: string[]): void { requireValid(new Set(values).size === values.length); }

/** Resolves dataset fields after semantic validation. Throws rather than substitute absent values. */
export function datasetFor(plan: SlidePlan, datasetId: string): Dataset {
  const found = plan.datasets.find(d => d.id === datasetId);
  if (!found) throw new SlideError("invalid-plan");
  return found;
}

/** Validates references/types/resources and fully decodes raster bytes; performs no external I/O. */
export async function validatePlan(input: unknown): Promise<SlidePlan> {
  const parsed = SlidePlanSchema.safeParse(input);
  if (!parsed.success) throw new SlideError("invalid-plan");
  const plan = parsed.data;
  const refs = references(plan);
  requireValid(refs.length > 0 && refs.length <= 6);
  unique([...refs, ...plan.datasets, ...plan.assets].map(x => x.id));
  unique(plan.layoutPlan.allowedLayouts);
  requireValid(plan.layoutPlan.preferredLayout === null || plan.layoutPlan.allowedLayouts.includes(plan.layoutPlan.preferredLayout));
  const sources = [...plan.datasets.flatMap(d => d.sources), ...plan.assets.flatMap(a => a.sources)];
  unique(sources.map(s => s.id));
  refs.forEach(r => { unique(r.sourceIds); r.sourceIds.forEach(s => requireValid(sources.some(source => source.id === s))); });
  let prose = 0;
  for (const block of plan.content) {
    if (block.kind === "text") prose += block.text.length;
    if (block.kind === "bullets") prose += block.items.join("").length;
    if (block.kind === "image") requireValid(plan.assets.some(a => a.id === block.assetId));
    if (block.kind === "table") {
      const d = datasetFor(plan, block.datasetId);
      unique(block.columns);
      requireValid(d.rows.length <= 12 && block.columns.every(c => d.fields.some(f => f.id === c)));
    }
  }
  requireValid(prose <= 1200);
  for (const d of plan.datasets) {
    unique(d.fields.map(f => f.id)); unique(d.rows.map(r => r.id));
    d.rows.forEach(r => {
      requireValid(Object.keys(r.values).length === d.fields.length);
      d.fields.forEach(f => {
        requireValid(Object.hasOwn(r.values, f.id) && typeof r.values[f.id] === f.type);
        if (f.type === "string") requireValid(String(r.values[f.id]).length <= 80);
      });
    });
  }
  for (const v of plan.visualizations) {
    if (v.type === "flow") {
      unique(v.nodes.map(n => n.id)); unique(v.edges.map(e => e.id));
      v.edges.forEach(e => requireValid(v.nodes.some(n => n.id === e.from) && v.nodes.some(n => n.id === e.to)));
      continue;
    }
    const d = datasetFor(plan, v.datasetId);
    const has = (key: string, type: string) => requireValid(d.fields.some(f => f.id === key && f.type === type));
    if (v.type === "scatter") { has(v.bindings.x, "number"); has(v.bindings.y, "number"); }
    else {
      has(v.bindings.category, "string");
      if (v.type === "bar" || v.type === "line") {
        unique(v.bindings.values); v.bindings.values.forEach(key => has(key, "number"));
      } else {
        has(v.bindings.value, "number");
        requireValid(d.rows.length <= 20);
        const values = d.rows.map(r => Number(r.values[v.bindings.value]));
        requireValid(values.every(n => n >= 0) && values.reduce((a, b) => a + b, 0) > 0);
        unique(d.rows.map(r => String(r.values[v.bindings.category])));
      }
    }
  }
  for (const asset of plan.assets) {
    requireValid(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(asset.base64));
    const bytes = Buffer.from(asset.base64, "base64");
    requireValid(bytes.length <= 1024 * 1024 && bytes.toString("base64") === asset.base64 && asset.width * asset.height <= 8_000_000);
    try {
      const decoder = sharp(bytes, { limitInputPixels: 8_000_000, failOn: "warning", animated: false });
      const meta = await decoder.metadata();
      requireValid((meta.format === "png" ? "image/png" : meta.format === "jpeg" ? "image/jpeg" : "") === asset.mimeType);
      requireValid(meta.width === asset.width && meta.height === asset.height && (meta.pages ?? 1) === 1);
      await decoder.raw().toBuffer();
    } catch { throw new SlideError("invalid-plan"); }
  }
  return plan;
}

function layoutFits(plan: SlidePlan, layoutId: RenderSpec["layoutId"], refs: ComponentReference[]): boolean {
  const headerHeight = Math.ceil(plan.storyline.title.length / 60) * 35 + Math.ceil(plan.storyline.keyMessage.length / 90) * 26 + 8;
  const capacity = layoutId === "title-body" ? 2 : layoutId === "metrics-visual" ? 3 : 6;
  if (headerHeight > 108 || refs.length > capacity) return false;
  for (const [index, ref] of refs.entries()) {
    const height = layoutId === "metrics-visual" && refs.length > 1 ? index === 0 ? 470 : 225 :
      refs.length <= 2 ? 470 : refs.length <= 4 ? 225 : 140;
    const width = refs.length === 1 ? 1150 : 550;
    const overhead = 110 + (Math.ceil(ref.title.length / 36) - 1) * 29 + (ref.title.length > 40 ? 40 : 0);
    const body = "kind" in ref && ref.kind === "text" ? ref.text : "kind" in ref && ref.kind === "bullets" ? ref.items.join("\n") : "";
    const lines = body.split("\n").reduce((n, s) => n + Math.max(1, Math.ceil(s.length / 36)), 0);
    if (body && lines * 24 + overhead > height) return false;
    if (height < 400 && "type" in ref) return false;
    if (height < 200 && "kind" in ref && ["table", "image"].includes(ref.kind)) return false;
    if ("kind" in ref && ref.kind === "table" && datasetFor(plan, ref.datasetId).rows.length * 34 + overhead + 26 > height) return false;
    if ("kind" in ref && ref.kind === "kpi" &&
      Math.ceil(String(ref.value).length / 24) * 52 + Math.ceil(ref.definition.length / 36) * 24 + overhead > height) return false;
    if ("kind" in ref && ref.kind === "image") {
      const caption = plan.assets.find(a => a.id === ref.assetId)!.caption ?? "";
      if (Math.ceil(caption.length / 36) * 21 + 80 + overhead > height) return false;
    }
    if ("type" in ref && ref.type !== "flow") {
      const data = datasetFor(plan, ref.datasetId);
      const b = ref.bindings;
      const legends = "value" in b ? data.rows.map(r => String(r.values[b.category])) :
        "values" in b ? b.values.map(k => data.fields.find(f => f.id === k)!.label) : ["Observations"];
      let rowWidth = 0, rowHeight = 32, controlsHeight = 0;
      for (const size of [245, 260, ...legends.map(s => s.length * 8 + 24), 150]) {
        const bounded = Math.min(width, size);
        if (rowWidth && rowWidth + 8 + bounded > width) { controlsHeight += rowHeight + 8; rowWidth = 0; rowHeight = 32; }
        rowHeight = Math.max(rowHeight, Math.ceil(size / width) * 32);
        rowWidth += (rowWidth ? 8 : 0) + bounded;
      }
      if (240 + controlsHeight + rowHeight + 26 + overhead > height) return false;
    }
  }
  return true;
}

/** Returns feasible caller-allowed layouts using the same fit rules as final selection validation. */
export function feasibleLayouts(plan: SlidePlan): RenderSpec["layoutId"][] {
  const refs = references(plan);
  return plan.layoutPlan.allowedLayouts.filter(layoutId => {
    // Only metrics-visual has unequal slots; the remaining short slots are interchangeable.
    if (layoutId === "metrics-visual") return refs.some((ref, index) =>
      layoutFits(plan, layoutId, [ref, ...refs.filter((_, i) => i !== index)]));
    return layoutFits(plan, layoutId, refs);
  });
}

/** Enforces published conservative layout capacities before rendering any required primary content. */
export function validateSpec(plan: SlidePlan, input: unknown): RenderSpec {
  const parsed = RenderSpecSchema.safeParse(input);
  if (!parsed.success) throw new SlideError("provider-output-invalid");
  const spec = parsed.data;
  const refs = references(plan);
  const invalid = () => { throw new SlideError("provider-output-invalid"); };
  if (spec.theme !== plan.theme || !plan.layoutPlan.allowedLayouts.includes(spec.layoutId) || spec.components.length !== refs.length) invalid();
  for (const key of ["id", "referenceId", "slotId"] as const) {
    if (new Set(spec.components.map(c => c[key])).size !== refs.length) invalid();
  }
  for (const c of spec.components) {
    if (!refs.some(r => r.id === c.referenceId) || Number(c.slotId.slice(1)) > refs.length) invalid();
  }
  const ordered = [...spec.components].sort((a, b) => Number(a.slotId.slice(1)) - Number(b.slotId.slice(1)))
    .map(c => refs.find(ref => ref.id === c.referenceId)!);
  if (!layoutFits(plan, spec.layoutId, ordered)) throw new SlideError("invalid-plan");
  return spec;
}
