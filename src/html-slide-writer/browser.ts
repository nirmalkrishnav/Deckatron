import * as echarts from "echarts/core";
import { BarChart, LineChart, PieChart, ScatterChart, type BarSeriesOption, type LineSeriesOption, type PieSeriesOption, type ScatterSeriesOption } from "echarts/charts";
import { GridComponent, LegendComponent, AriaComponent, type GridComponentOption, type LegendComponentOption } from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import type { BrowserPayload, ChartPayload } from "./render.js";

echarts.use([BarChart, LineChart, PieChart, ScatterChart, GridComponent, LegendComponent, AriaComponent, SVGRenderer]);
type Options = echarts.ComposeOption<BarSeriesOption | LineSeriesOption | PieSeriesOption | ScatterSeriesOption | GridComponentOption | LegendComponentOption>;
const payload: BrowserPayload = JSON.parse(document.getElementById("slide-data")!.textContent!);
const dialog = document.querySelector<HTMLDialogElement>("#detail-dialog")!;
const detailContent = document.getElementById("detail-content")!;
let focusReturn: HTMLElement | null = null;
const charts = new Map<string, { instance: echarts.EChartsType; payload: ChartPayload }>();
const graphSelections = new Map<string, string>();
const tableSelections = new Map<string, string>();

function open(templateId: string, origin: HTMLElement): void {
  const template = document.getElementById(templateId);
  if (!(template instanceof HTMLTemplateElement)) throw new Error("Missing packaged detail");
  const fragment = template.content.cloneNode(true);
  if (!dialog.open) focusReturn = origin;
  detailContent.replaceChildren(fragment);
  graphSelections.forEach((itemId, graphId) => selectGraph(graphId, itemId));
  tableSelections.forEach((rowId, tableId) => selectTable(tableId, rowId));
  if (!dialog.open) dialog.showModal();
  document.getElementById("close-dialog")!.focus();
}
dialog.addEventListener("close", () => { detailContent.replaceChildren(); focusReturn?.focus(); });
document.getElementById("close-dialog")!.addEventListener("click", () => dialog.close());
function selectPoint(item: ChartPayload, seriesIndex: number, dataIndex: number): void {
  const state = charts.get(item.id)!;
  state.instance.dispatchAction({ type: "downplay" });
  state.instance.dispatchAction({ type: "highlight", seriesIndex, dataIndex });
  const row = item.dataset.rows[dataIndex];
  if (!row) return;
  const pointSelect = document.querySelector<HTMLSelectElement>(`[data-point-for="${item.id}"]`)!;
  const seriesSelect = document.querySelector<HTMLSelectElement>(`[data-series-for="${item.id}"]`)!;
  pointSelect.value = String(dataIndex);
  seriesSelect.value = String(item.chart.type === "pie" || item.chart.type === "donut" ? dataIndex : seriesIndex);
  document.getElementById(`status-${item.id}`)!.textContent = `${row.id}: ${item.dataset.fields.map(f => `${f.label}: ${row.values[f.id]} ${f.unit ?? ""}`).join("; ")}`;
}
function selectGraph(graphId: string, itemId: string): void {
  graphSelections.set(graphId, itemId);
  document.querySelectorAll<SVGElement>(`svg[data-graph-for="${graphId}"] [data-graph-item]`).forEach(node => node.setAttribute("data-selected", String(node.dataset.graphItem === itemId)));
  document.querySelectorAll<HTMLButtonElement>(`button[data-graph-for="${graphId}"]`).forEach(button => button.setAttribute("aria-pressed", String(button.dataset.graphSelect === itemId)));
}
function selectTable(tableId: string, rowId: string): void {
  tableSelections.set(tableId, rowId);
  document.querySelectorAll<HTMLTableRowElement>(`tr[data-table-for="${tableId}"]`).forEach(row => row.classList.toggle("selected", row.dataset.rowId === rowId));
  document.querySelectorAll<HTMLButtonElement>(`button[data-row-for="${tableId}"]`).forEach(button => button.setAttribute("aria-pressed", String(button.dataset.rowSelect === rowId)));
}
for (const item of payload.charts) {
  const { chart, dataset, theme } = item;
  const color = theme === "dark" ? "#f4f7fc" : "#14243a";
  const palette = theme === "dark" ? ["#a9d2ff", "#ffcb81", "#bfeb9b", "#f7b5d7"] : ["#164d89", "#8b4300", "#296030", "#882359"];
  const fieldLabel = (key: string) => {
    const f = dataset.fields.find(f => f.id === key)!;
    return `${f.label}${f.unit ? ` (${f.unit})` : ""}`;
  };
  const options: Options = {
    animation: false, color: palette, textStyle: { color, fontFamily: "system-ui" },
    aria: { enabled: true, label: { description: chart.description }, decal: { show: true } },
    legend: { show: false, textStyle: { color } },
  };
  if (chart.type === "scatter") {
    options.xAxis = { type: "value", name: fieldLabel(chart.bindings.x), nameLocation: "middle", nameGap: 32, axisLabel: { color }, nameTextStyle: { color } };
    options.yAxis = { type: "value", name: fieldLabel(chart.bindings.y), axisLabel: { color }, nameTextStyle: { color } };
    options.grid = { top: 42, right: 20, bottom: 60, left: 80 };
    options.series = [{ type: "scatter", name: "Observations", symbolSize: 14, data: dataset.rows.map(r => ({ id: r.id, name: r.id, value: [Number(r.values[chart.bindings.x]), Number(r.values[chart.bindings.y])] })) }];
  } else if (chart.type === "bar" || chart.type === "line") {
    options.grid = { top: 42, right: 20, bottom: 60, left: 80 };
    options.xAxis = { type: "category", name: fieldLabel(chart.bindings.category), nameLocation: "middle", nameGap: 32, data: dataset.rows.map(r => String(r.values[chart.bindings.category])), axisLabel: { color } };
    options.yAxis = { type: "value", name: chart.bindings.values.map(fieldLabel).join(", "), axisLabel: { color }, nameTextStyle: { color } };
    options.series = chart.bindings.values.map(key => ({ type: chart.type, id: key, name: key, emphasis: { focus: "series" }, data: dataset.rows.map(r => Number(r.values[key])) }));
  } else {
    options.series = [{ type: "pie", radius: chart.type === "donut" ? ["35%", "65%"] : "65%", label: { color }, data: dataset.rows.map(r => ({ id: r.id, name: String(r.values[chart.bindings.category]), value: Number(r.values[chart.bindings.value]) })) }];
  }
  const instance = echarts.init(document.getElementById(`chart-${item.id}`)!, undefined, { renderer: "svg" });
  instance.setOption(options);
  charts.set(item.id, { instance, payload: item });
  instance.on("click", event => {
    if ("dataIndex" in event && typeof event.dataIndex === "number") selectPoint(item, "seriesIndex" in event && typeof event.seriesIndex === "number" ? event.seriesIndex : 0, event.dataIndex);
  });
  instance.on("legendselectchanged", event => {
    if (typeof event !== "object" || event === null || !("selected" in event) || typeof event.selected !== "object" || event.selected === null) return;
    const selected = event.selected;
    document.querySelectorAll<HTMLButtonElement>(`[data-legend-for="${item.id}"]`).forEach(button => button.setAttribute("aria-pressed", String(Reflect.get(selected, button.dataset.legend!))));
  });
}
document.addEventListener("change", event => {
  if (!(event.target instanceof HTMLSelectElement)) return;
  const id = event.target.dataset.pointFor ?? event.target.dataset.seriesFor;
  if (!id) return;
  const item = charts.get(id)!.payload;
  const point = document.querySelector<HTMLSelectElement>(`[data-point-for="${id}"]`)!;
  const series = document.querySelector<HTMLSelectElement>(`[data-series-for="${id}"]`)!;
  const pie = item.chart.type === "pie" || item.chart.type === "donut";
  if (pie && event.target.dataset.seriesFor) selectPoint(item, 0, Number(series.value));
  else if (point.value !== "") selectPoint(item, pie ? 0 : Number(series.value), Number(point.value));
});
document.addEventListener("click", event => {
  if (!(event.target instanceof Element)) return;
  const graphItem = event.target.closest<SVGElement>("[data-graph-item]");
  if (graphItem) {
    const graph = graphItem.closest<SVGElement>("svg[data-graph-for]")!;
    selectGraph(graph.dataset.graphFor!, graphItem.dataset.graphItem!);
  }
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.rowFor) selectTable(button.dataset.rowFor, button.dataset.rowSelect!);
  if (button.dataset.open) open(button.dataset.open, button);
  if (button.dataset.select) {
    const next = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(next));
    document.getElementById(`component-${button.dataset.select}`)!.classList.toggle("selected", next);
  }
  if (button.dataset.graphSelect) {
    selectGraph(button.dataset.graphFor!, button.dataset.graphSelect);
  }
  if (button.dataset.legendFor) charts.get(button.dataset.legendFor)!.instance.dispatchAction({ type: "legendToggleSelect", name: button.dataset.legend });
  if (button.id === "reset") {
    graphSelections.clear(); tableSelections.clear();
    document.querySelectorAll("[aria-pressed]").forEach(node => node.setAttribute("aria-pressed", node.hasAttribute("data-legend") ? "true" : "false"));
    document.querySelectorAll(".selected").forEach(node => node.classList.remove("selected"));
    document.querySelectorAll("[data-graph-item]").forEach(node => node.removeAttribute("data-selected"));
    document.querySelectorAll<HTMLSelectElement>("[data-point-for]").forEach(node => { node.value = ""; });
    document.querySelectorAll<HTMLSelectElement>("[data-series-for]").forEach(node => { node.value = "0"; });
    document.querySelectorAll(".chart-status").forEach(node => { node.textContent = ""; });
    charts.forEach(({ instance }) => { instance.dispatchAction({ type: "downplay" }); instance.dispatchAction({ type: "legendAllSelect" }); });
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !dialog.open) {
    charts.forEach(({ instance }) => instance.dispatchAction({ type: "downplay" }));
    document.querySelectorAll(".chart-status").forEach(node => { node.textContent = ""; });
  }
});
document.documentElement.dataset.slideReady = "true";
