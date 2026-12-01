import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import dagre from "@dagrejs/dagre";
import { SlideError, datasetFor, references, validateSpec, type SlidePlan, type RenderSpec, type Dataset, type Chart, type ComponentReference } from "./contracts.js";
import { digest, type RenderedSlide } from "./generator.js";

/** Only referenced chart fields and rows are embedded in the browser payload. */
export interface ChartPayload { id: string; chart: Chart; dataset: Dataset; theme: SlidePlan["theme"] }
export interface BrowserPayload { charts: ChartPayload[] }
const css = `
*{box-sizing:border-box}body{margin:0;font:18px/1.35 system-ui,sans-serif;background:#e8edf4;color:#14243a}
body.dark{background:#101b2c;color:#f4f7fc;--panel:#17283f;--border:#93a9c5;--accent:#a9d2ff}
body.light{--panel:#fff;--border:#536a87;--accent:#164d89}
main{width:1280px;height:720px;padding:24px 32px;display:grid;grid-template-rows:108px 1fr 44px;gap:12px}
h1{font-size:30px;line-height:1.15;margin:0 0 8px;overflow-wrap:anywhere}header p{margin:0;font-size:19px}
h2{font-size:21px;margin:0 0 10px;overflow-wrap:anywhere}p{margin:0 0 8px;overflow-wrap:anywhere}ul{margin:0;padding-left:24px}
.grid{display:grid;gap:14px;min-height:0;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(0,1fr)}
.single{grid-template-columns:minmax(0,1fr)}.metrics-visual>:first-child{grid-row:span 2}
article{background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:16px;min-height:0;min-width:0;display:flex;flex-direction:column;position:relative}
article.strong{border-width:3px}article.selected{outline:3px solid var(--accent);outline-offset:-5px}
.body{min-height:0;flex:1}.controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}
button,select{font:inherit;font-size:15px;min-height:32px;max-width:100%;border:1px solid var(--border);border-radius:5px;padding:4px 10px;color:inherit;background:var(--panel)}
button{cursor:pointer}button[aria-pressed=true]{border:3px double var(--accent);font-weight:bold}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
.kpi{font-size:38px;font-weight:bold}.unit{font-size:17px}
table{border-collapse:collapse;width:100%;font-size:16px}th,td{text-align:left;padding:3px 6px;border-bottom:1px solid var(--border);overflow-wrap:anywhere}
tr.selected{outline:3px double var(--accent);outline-offset:-3px}
td button{font-size:13px;min-height:26px;padding:2px 6px}
.chart{height:240px;width:100%}.chart-controls{font-size:14px}.chart-controls select{max-width:200px}
.chart-status{font-size:15px;min-height:22px;margin-top:4px}
figure{margin:0;height:100%;display:flex;flex-direction:column;align-items:center;gap:4px}
.body>figure{height:calc(100% - 42px)}.body>figure+button{margin-top:8px}
figure img{height:0;flex:1 1 0;max-width:100%;min-height:0;object-fit:contain;image-rendering:auto}
figure.cover img{object-fit:cover;width:100%}figcaption{font-size:15px;flex:none;overflow-wrap:anywhere}
.flow{height:290px;width:100%}.flow rect{fill:var(--panel);stroke:var(--border);stroke-width:2}.flow text{fill:currentColor;font:18px system-ui}.flow path{stroke:var(--accent);fill:none;stroke-width:2}
.flow [data-selected=true] rect,.flow [data-selected=true] path{stroke-width:5}.flow text.edge-label{font-size:14px}
footer{display:flex;align-items:center;justify-content:space-between;font-size:13px}
dialog{max-width:1000px;max-height:640px;width:80%;background:var(--panel);color:inherit;border:2px solid var(--border);border-radius:12px;padding:24px}
dialog::backdrop{background:#0009}dialog .close{float:right}dialog img{max-width:100%;max-height:450px;object-fit:contain}
#detail-content{overflow:auto;max-height:500px;white-space:normal}#detail-content p{white-space:pre-wrap}pre{white-space:pre-wrap;font-size:12px}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`;

function sourceText(plan: SlidePlan, ids: string[]): string {
  const all = [...plan.datasets.flatMap(d => d.sources), ...plan.assets.flatMap(a => a.sources)];
  return ids.map(id => { const s = all.find(s => s.id === id); if (!s) throw new SlideError("invalid-plan"); return s.label; }).join("; ");
}
function targetId(kind: "row" | "details" | "relationships" | "data" | "image" | "arrow", ...ids: string[]): string {
  // Validated caller IDs cannot contain colons, keeping kinds and segments unambiguous.
  return [kind, ...ids].join(":");
}
function DataTable({ data, columns, prefix }: { data: Dataset; columns: string[]; prefix: string }) {
  const fields = columns.map(c => { const f = data.fields.find(f => f.id === c); if (!f) throw new SlideError("invalid-plan"); return f; });
  return <table><thead><tr>{fields.map(f => <th key={f.id} scope="col">{f.label}{f.unit ? ` (${f.unit})` : ""}</th>)}<th scope="col">Inspect</th></tr></thead><tbody>
    {data.rows.map(row => <tr key={row.id} data-table-for={prefix} data-row-id={row.id}>{fields.map(f => <td key={f.id}>{row.values[f.id]}</td>)}<td><button type="button" data-row-for={prefix} data-row-select={row.id} aria-pressed="false" data-open={targetId("row", prefix, row.id)}>Row {row.id}</button>
      <template id={targetId("row", prefix, row.id)}><h3>Row {row.id}</h3>{fields.map(f => <p key={f.id}>{f.label}: {row.values[f.id]} {f.unit ?? ""}</p>)}</template></td></tr>)}
  </tbody></table>;
}
function Flow({ chart }: { chart: Extract<SlidePlan["visualizations"][number], { type: "flow" }> }) {
  const graph = new dagre.graphlib.Graph({ multigraph: true }).setGraph({ rankdir: "LR", marginx: 12, marginy: 12, ranksep: 100 }).setDefaultEdgeLabel(() => ({}));
  chart.nodes.forEach(n => graph.setNode(n.id, { width: Math.max(130, Math.min(300, n.label.length * 11)), height: 66 }));
  chart.edges.forEach(e => graph.setEdge(e.from, e.to, { width: e.label.length * 9, height: 22, label: e.label }, e.id));
  dagre.layout(graph);
  const geometry = graph.graph();
  if (!Number.isFinite(geometry.width) || !Number.isFinite(geometry.height)) throw new SlideError("render-failed");
  return <svg className="flow" data-graph-for={chart.id} viewBox={`0 0 ${geometry.width} ${geometry.height}`} role="img" aria-label={chart.description}>
    <defs><marker id={targetId("arrow", chart.id)} markerWidth="8" markerHeight="8" refX="8" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" /></marker></defs>
    {chart.edges.map(e => {
      const edge = graph.edge({ v: e.from, w: e.to, name: e.id });
      if (!edge.points.every((p: { x: number; y: number }) => Number.isFinite(p.x) && Number.isFinite(p.y))) throw new SlideError("render-failed");
      return <g key={e.id} data-graph-item={e.id}><path d={edge.points.map((p: { x: number; y: number }, i: number) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ")} markerEnd={`url(#${targetId("arrow", chart.id)})`} /><text className="edge-label" x={edge.x} y={edge.y} textAnchor="middle">{e.label}</text></g>;
    })}
    {chart.nodes.map(n => { const box = graph.node(n.id); if (![box.x, box.y, box.width, box.height].every(Number.isFinite)) throw new SlideError("render-failed"); return <g key={n.id} data-graph-item={n.id}><rect x={box.x - box.width / 2} y={box.y - box.height / 2} width={box.width} height={box.height} rx="8" /><text x={box.x} y={box.y + 6} textAnchor="middle">{n.label}</text></g>; })}
  </svg>;
}
function chartData(plan: SlidePlan, chart: Chart): Dataset {
  const data = datasetFor(plan, chart.datasetId);
  const b = chart.bindings;
  const keys = "x" in b ? [b.x, b.y] : "values" in b ? [b.category, ...b.values] : [b.category, b.value];
  return { ...data, fields: data.fields.filter(f => keys.includes(f.id)), rows: data.rows.map(row => ({ id: row.id, values: Object.fromEntries(keys.map(k => [k, row.values[k]])) })) };
}
function Component({ plan, ref, charts }: { plan: SlidePlan; ref: ComponentReference; charts: ChartPayload[] }) {
  if ("type" in ref) {
    if (ref.type === "flow") return <>
      <Flow chart={ref} />
      <button type="button" data-open={targetId("relationships", ref.id)}>Inspect nodes and relationships</button>
      <template id={targetId("relationships", ref.id)}><p>{ref.description}</p><h3>Nodes</h3>{ref.nodes.map(n => <p key={n.id}><button type="button" data-graph-for={ref.id} data-graph-select={n.id} aria-pressed="false">{n.label}</button> {n.details}</p>)}<h3>Relationships</h3>{ref.edges.map(e => <p key={e.id}><button type="button" data-graph-for={ref.id} data-graph-select={e.id} aria-pressed="false">{e.from} → {e.to}: {e.label}</button> {e.details}</p>)}</template>
    </>;
    const data = chartData(plan, ref);
    charts.push({ id: ref.id, chart: ref, dataset: data, theme: plan.theme });
    const b = ref.bindings;
    const legends = "category" in b && "value" in b ? data.rows.map(r => ({ id: String(r.values[b.category]), label: String(r.values[b.category]) })) :
      "values" in b ? b.values.map(id => ({ id, label: data.fields.find(f => f.id === id)!.label })) : [{ id: "Observations", label: "Observations" }];
    const seriesLabel = (s: typeof legends[number]) => legends.filter(other => other.label === s.label).length > 1 ? `${s.label} (${s.id})` : s.label;
    return <>
      <div className="chart" id={`chart-${ref.id}`} role="img" aria-label={ref.description}></div>
      <div className="chart-controls controls">
        <label>Point <select data-point-for={ref.id}><option value="">Choose point</option>{data.rows.map((r, i) => <option value={i} key={r.id}>{r.id}{"category" in b ? `: ${r.values[b.category]}` : ""}</option>)}</select></label>
        <label>Series <select data-series-for={ref.id}>{legends.map((s, i) => <option key={s.id} value={i}>{seriesLabel(s)}</option>)}</select></label>
        {legends.map(s => <button key={s.id} type="button" data-legend-for={ref.id} data-legend={s.id} aria-label={seriesLabel(s)} aria-pressed="true">{s.label}</button>)}
        <button type="button" data-open={targetId("data", ref.id)}>Data and sources</button>
      </div>
      <p className="chart-status" id={`status-${ref.id}`} role="status" aria-live="polite"></p>
      <template id={targetId("data", ref.id)}><p>{ref.description}</p><DataTable data={data} columns={data.fields.map(f => f.id)} prefix={ref.id} /><p>{data.sources.map(s => s.label).join("; ")}</p></template>
    </>;
  }
  switch (ref.kind) {
    case "text": return <p>{ref.text}</p>;
    case "bullets": return <ul>{ref.items.map((s, i) => <li key={i}>{s}</li>)}</ul>;
    case "kpi": return <><p className="kpi">{ref.value} <span className="unit">{ref.unit}</span></p><p>{ref.definition}</p></>;
    case "table": return <DataTable data={datasetFor(plan, ref.datasetId)} columns={ref.columns} prefix={ref.id} />;
    case "image": {
      const asset = plan.assets.find(a => a.id === ref.assetId);
      if (!asset) throw new SlideError("invalid-plan");
      const image = <img src={`data:${asset.mimeType};base64,${asset.base64}`} alt={asset.alt} />;
      return <><figure className={ref.fit}>{image}<figcaption>{asset.caption}</figcaption></figure>
        <button type="button" data-open={targetId("image", ref.id)}>Enlarge image</button>
        <template id={targetId("image", ref.id)}>{image}<p>{asset.caption}</p><p>{asset.sources.map(s => s.label).join("; ")}</p></template></>;
    }
  }
}

/** Renders validated data into standalone HTML. Reads only build-owned runtime assets; never caller paths. */
export function renderSlide(plan: SlidePlan, input: RenderSpec): RenderedSlide {
  const spec = validateSpec(plan, input);
  const charts: ChartPayload[] = [];
  const runtime = readFileSync(new URL("./runtime.js", import.meta.url), "utf8");
  const info: { versions: Record<string, string>; notices: string } = JSON.parse(readFileSync(new URL("./runtime.json", import.meta.url), "utf8"));
  const ordered = [...spec.components].sort((a, b) => Number(a.slotId.slice(1)) - Number(b.slotId.slice(1)));
  const refs = references(plan);
  const content = renderToStaticMarkup(<>
    <main aria-label="Presentation slide"><header><h1>{plan.storyline.title}</h1><p>{plan.storyline.keyMessage}</p></header>
      <section className={`grid ${ordered.length === 1 ? "single" : ""} ${spec.layoutId}`} aria-label="Slide content">
        {ordered.map(c => {
          const ref = refs.find(r => r.id === c.referenceId);
          if (!ref) throw new SlideError("render-failed");
          return <article id={`component-${ref.id}`} key={c.id} className={c.emphasis}><h2>{ref.title}</h2><div className="body"><Component plan={plan} ref={ref} charts={charts} /></div>
            <div className="controls"><button type="button" data-select={ref.id} aria-pressed="false">Select {ref.title}</button><button type="button" data-open={targetId("details", ref.id)}>Details and source</button></div>
            <template id={targetId("details", ref.id)}><p>{"details" in ref ? ref.details : ref.description}</p><p>{sourceText(plan, ref.sourceIds)}</p></template>
          </article>;
        })}
      </section>
      <footer><span>Interactive slide · {plan.slideId}</span><button type="button" id="reset">Reset selections</button><button type="button" data-open="licenses">Runtime notices</button></footer>
    </main>
    <dialog id="detail-dialog" aria-labelledby="dialog-title"><button type="button" className="close" id="close-dialog">Close</button><h2 id="dialog-title">Slide details</h2><div id="detail-content"></div></dialog>
    <template id="licenses"><pre>{info.notices}</pre></template>
  </>);
  const payload: BrowserPayload = { charts };
  const data = JSON.stringify(payload).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e").replaceAll("&", "\\u0026");
  const script = runtime.replace(/<\/script/gi, "<\\/script");
  const hash = (bytes: string) => createHash("sha256").update(bytes).digest("base64");
  const policy = `default-src 'none'; script-src 'sha256-${hash(script)}'; style-src 'sha256-${hash(css)}'; style-src-attr 'none'; img-src data:; connect-src 'none'; font-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'`;
  const head = renderToStaticMarkup(<head><meta charSet="utf-8" /><meta httpEquiv="Content-Security-Policy" content={policy} /><meta name="viewport" content="width=1280" /><title>{plan.storyline.title}</title></head>);
  return {
    html: `<!doctype html><html lang="en">${head}<body class="${plan.theme}"><style>${css}</style>${content}<script type="application/json" id="slide-data">${data}</script><script>${script}</script></body></html>`,
    runtimeVersions: info.versions,
    resourceDigests: {
      runtime: digest(script), css: digest(css), data: digest(data),
      ...Object.fromEntries(plan.assets.filter(a => plan.content.some(c => c.kind === "image" && c.assetId === a.id))
        .map(a => [`image:${a.id}`, createHash("sha256").update(Buffer.from(a.base64, "base64")).digest("hex")])),
    },
    interactions: ["select", "details", ...(charts.length ? ["legend-toggle"] : []), ...(plan.content.some(c => c.kind === "image") ? ["image-inspect"] : []), "reset"],
  };
}
