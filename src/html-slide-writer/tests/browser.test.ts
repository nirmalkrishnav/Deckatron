import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { after, before, test } from "node:test";
import { chromium, type Browser, type Page } from "playwright";
import { references, validatePlan, RenderSpecSchema, SlidePlanSchema, type SlidePlan } from "../contracts.js";
import { renderSlide } from "../render.js";

let browser: Browser;
before(async () => { browser = await chromium.launch({ channel: "msedge", headless: true }); });
after(async () => { await browser?.close(); });

async function withSlide(name: string, theme: "light" | "dark", run: (page: Page) => Promise<void>, mutate?: (raw: SlidePlan) => void): Promise<void> {
  const raw = SlidePlanSchema.parse(JSON.parse(readFileSync(new URL(`../../examples/${name}.json`, import.meta.url), "utf8")));
  raw.theme = theme; mutate?.(raw);
  const plan = await validatePlan(raw);
  const ordered = plan.layoutPlan.preferredLayout === "metrics-visual" ? [...plan.visualizations, ...plan.content] : references(plan);
  const spec = RenderSpecSchema.parse({ schemaVersion: "1.0", layoutId: plan.layoutPlan.preferredLayout, theme, components: ordered.map((r, i) => ({ id: `c${i}`, referenceId: r.id, slotId: `s${i + 1}`, emphasis: "normal" })) });
  const rendered = renderSlide(plan, spec);
  assert(Buffer.byteLength(rendered.html) <= 8 * 1024 * 1024);
  const dir = mkdtempSync(join(tmpdir(), "deckatron-offline-"));
  const file = join(dir, "slide.html");
  writeFileSync(file, rendered.html);
  const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors: string[] = [];
  const externalRequests: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("request", request => { if (/^https?:|^wss?:/.test(request.url())) externalRequests.push(request.url()); });
  try {
    await page.goto(pathToFileURL(file).href);
    await page.waitForSelector("html[data-slide-ready=true]");
    await run(page);
    assert.deepEqual(externalRequests, [], `${name}: external requests`);
    assert.deepEqual(errors, [], `${name}: browser/CSP errors`);
  } finally { await context.close(); rmSync(dir, { recursive: true, force: true }); }
}
async function assertFits(page: Page, name: string): Promise<void> {
  const clipped = await page.evaluate(() => {
    const main = document.querySelector("main")!.getBoundingClientRect();
    return [...document.querySelectorAll("article,.body,header,h1,article p,article ul")].filter(node => {
      const e = node as HTMLElement;
      const box = e.getBoundingClientRect();
      const boundary = e.tagName === "H1" ? e.parentElement!.getBoundingClientRect() : main;
      const verticalOverflow = e.tagName !== "H1" && e.scrollHeight > e.clientHeight + 2;
      return box.bottom > boundary.bottom + 1 || box.right > boundary.right + 1 || verticalOverflow || e.scrollWidth > e.clientWidth + 2;
    }).map(node => `${node.tagName}.${node.className}`);
  });
  assert.deepEqual(clipped, [], `${name} clipping`);
}
test("all families in both themes work independently offline with no clipping or console/CSP errors", async () => {
  for (const name of ["native", "bar-line", "pie-donut", "scatter", "flow", "images"]) for (const theme of ["light", "dark"] as const) {
    await withSlide(name, theme, async page => {
      await assertFits(page, `${name}/${theme}`);
      const select = page.locator("[data-select]").first();
      await select.focus(); await page.keyboard.press("Space");
      assert.equal(await select.getAttribute("aria-pressed"), "true");
      const focus = await select.evaluate(e => getComputedStyle(e).outlineStyle);
      assert.notEqual(focus, "none");
      await page.locator("#reset").click();
      assert.equal(await select.getAttribute("aria-pressed"), "false");
      await page.locator("[data-open]").first().focus(); await page.keyboard.press("Enter");
      assert(await page.locator("dialog").evaluate(e => (e as HTMLDialogElement).open));
      await page.keyboard.press("Escape");
      assert.equal(await page.locator("dialog").evaluate(e => (e as HTMLDialogElement).open), false);
      assert.equal(await page.locator("[data-open]").first().evaluate(e => e === document.activeElement), true);
      if (["bar-line", "pie-donut", "scatter"].includes(name)) {
        const chart = page.locator(".chart").first();
        assert(await chart.locator("svg").count());
        const descriptions: string[] = await page.locator("#slide-data").evaluate(e => JSON.parse(e.textContent!).charts.map((c: { chart: { description: string } }) => c.chart.description));
        for (const description of descriptions) assert(await page.getByRole("img", { name: description, exact: true }).count(), description);
        assert((await chart.ariaSnapshot()).startsWith("- img"));
        const point = page.locator("[data-point-for]").first();
        await point.selectOption("0");
        assert((await page.locator(".chart-status").first().innerText()).length > 0);
        await page.locator("[data-legend-for]").first().click();
        assert.equal(await page.locator("[data-legend-for]").first().getAttribute("aria-pressed"), "false");
        await page.locator("#reset").click();
        assert.equal(await page.locator("[data-legend-for]").first().getAttribute("aria-pressed"), "true");
      }
      if (name === "images") {
        await page.getByRole("button", { name: "Enlarge image", exact: true }).first().click();
        assert(await page.locator("dialog img").evaluate(e => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth === 8));
        await page.keyboard.press("Escape");
      }
      if (name === "flow") {
        const node = page.locator("[data-graph-item]").filter({ has: page.locator("rect") }).first();
        await node.locator("text").click();
        const selectedId = await node.getAttribute("data-graph-item");
        await page.getByText("Inspect nodes and relationships", { exact: true }).click();
        assert.equal(await page.locator(`[data-graph-select="${selectedId}"]`).getAttribute("aria-pressed"), "true");
        await page.locator("[data-graph-select]").first().click();
        assert(await page.locator("[data-graph-item][data-selected=true]").count());
        assert((await page.locator("#detail-content").innerText()).includes("plan"));
        await page.keyboard.press("Escape");
      }
      if (name === "native") {
        assert((await page.locator("table").innerText()).includes("42"));
        await page.getByRole("button", { name: "Row q1", exact: true }).click();
        assert((await page.locator("#detail-content").innerText()).includes("35"));
        await page.keyboard.press("Escape");
        assert.equal(await page.getByRole("button", { name: "Row q1", exact: true }).getAttribute("aria-pressed"), "true");
        assert.equal(await page.locator("tr[data-row-id=q1]").getAttribute("class"), "selected");
        await page.locator("#reset").click();
        assert.equal(await page.getByRole("button", { name: "Row q1", exact: true }).getAttribute("aria-pressed"), "false");
      }
    });
  }
});
test("dense chart values, coincident scatter identities and hostile delimiters remain factual and inert", async () => {
  await withSlide("scatter", "dark", async page => {
    await page.locator("[data-point-for]").selectOption("1");
    assert((await page.locator(".chart-status").innerText()).includes("team-b"));
    assert((await page.locator(".chart-status").innerText()).includes("80 USD"));
  });
  await withSlide("scatter", "light", async page => {
    await page.locator("[data-point-for]").selectOption("199");
    assert((await page.locator(".chart-status").innerText()).includes("r199"));
    await assertFits(page, "dense scatter");
  }, raw => {
    raw.datasets[0].rows = Array.from({ length: 200 }, (_, i) => ({ id: `r${i}`, values: { time: i, cost: i * 2 } }));
  });
  await withSlide("bar-line", "light", async page => {
    assert.equal(await page.evaluate(() => Reflect.get(window, "injected")), undefined);
    await page.locator("[data-point-for]").first().selectOption("0");
    assert((await page.locator(".chart-status").first().innerText()).includes("</script>"));
    await assertFits(page, "long title and hostile label");
  }, raw => {
    raw.datasets[0].rows[0].values.period = "</script><script>window.injected=1</script>";
    raw.storyline = { title: "A long title with deliberate wrapping to exercise layout near the declared canvas boundary", purpose: "", keyMessage: "Labels and factual values remain intact." };
  });
});
test("pointer chart selection and native legend state synchronize; metrics-visual fits both themes", async () => {
    await withSlide("scatter", "light", async page => {
      const points = page.locator(".chart svg path[fill='#164d89']");
      const count = await points.count(); assert(count >= 3);
      await points.last().click();
      assert.equal(await page.locator("[data-point-for]").inputValue(), "2");
      assert((await page.locator(".chart-status").innerText()).includes("team-c"));
      await page.locator("[data-legend-for]").click();
      await page.waitForFunction(() => document.querySelectorAll(".chart svg path[fill='#164d89']").length === 0);
      assert.equal(await points.count(), 0);
      await page.locator("#reset").click();
      await page.waitForFunction(expected => document.querySelectorAll(".chart svg path[fill='#164d89']").length === expected, count);
      assert.equal(await points.count(), count);
    });
    for (const theme of ["light", "dark"] as const) await withSlide("scatter", theme, async page => {
      await assertFits(page, `metrics-visual/${theme}`);
      assert.equal(await page.locator(".chart").count(), 1);
    }, raw => {
      raw.layoutPlan = { allowedLayouts: ["metrics-visual"], preferredLayout: "metrics-visual" };
      raw.content = [0, 1].map(i => ({ id: `kpi${i}`, kind: "kpi", title: "Supplied KPI", value: 42, unit: "USD", definition: "Caller-defined metric", details: null, sourceIds: [] }));
  });
});
test("theme text and control borders meet measured contrast and reduced motion is honored", async () => {
  for (const theme of ["light", "dark"] as const) await withSlide("native", theme, async page => {
    const ratios = await page.evaluate(() => {
      const rgb = (s: string) => s.match(/\d+/g)!.slice(0, 3).map(Number).map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4);
      const luminance = (s: string) => { const [r, g, b] = rgb(s); return .2126 * r + .7152 * g + .0722 * b; };
      const ratio = (a: string, b: string) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
      const article = document.querySelector("article")!;
      const text = getComputedStyle(article);
      const button = getComputedStyle(article.querySelector("button")!);
      return { text: ratio(text.color, text.backgroundColor), border: ratio(button.borderColor, button.backgroundColor), reduced: matchMedia("(prefers-reduced-motion: reduce)").matches };
    });
    assert(ratios.text >= 4.5); assert(ratios.border >= 3); assert(ratios.reduced);
  });
});
test("distinct series with equal display labels toggle independently in bar and line charts", async () => {
  await withSlide("bar-line", "light", async page => {
    for (const [id, attribute] of [["revenue-chart", "fill"], ["capacity-chart", "stroke"]]) {
      const buttons = page.locator(`[data-legend-for="${id}"]`);
      assert.equal(await buttons.count(), 2);
      assert.deepEqual(await buttons.allTextContents(), ["Measure", "Measure"]);
      const first = page.locator(`#chart-${id} path[${attribute}='#164d89']`);
      const second = page.locator(`#chart-${id} path[${attribute}='#8b4300']`);
      const firstCount = await first.count(), secondCount = await second.count();
      assert(firstCount > 0 && secondCount > 0);
      await buttons.nth(0).click();
      assert.equal(await buttons.nth(0).getAttribute("aria-pressed"), "false");
      assert.equal(await buttons.nth(1).getAttribute("aria-pressed"), "true");
      await page.waitForFunction(({ id, attribute }) =>
        document.querySelectorAll(`#chart-${id} path[${attribute}='#164d89']`).length === 0, { id, attribute });
      assert.equal(await second.count(), secondCount);
      await page.locator(`[data-series-for="${id}"]`).selectOption("1");
      await page.locator(`[data-point-for="${id}"]`).selectOption("1");
      assert((await page.locator(`#status-${id}`).innerText()).includes("p2: Period: Q2"));
      await page.locator("#reset").click();
      await page.waitForFunction(({ id, attribute, firstCount }) =>
        document.querySelectorAll(`#chart-${id} path[${attribute}='#164d89']`).length === firstCount, { id, attribute, firstCount });
      await buttons.nth(1).click();
      assert.equal(await buttons.nth(0).getAttribute("aria-pressed"), "true");
      assert.equal(await buttons.nth(1).getAttribute("aria-pressed"), "false");
      await page.waitForFunction(({ id, attribute }) =>
        document.querySelectorAll(`#chart-${id} path[${attribute}='#8b4300']`).length === 0, { id, attribute });
      assert.equal(await first.count(), firstCount);
      await page.locator("#reset").click();
    }
    await assertFits(page, "equal series labels");
  }, raw => {
    raw.datasets[0].fields.filter(f => f.type === "number").forEach(f => { f.label = "Measure"; });
    for (const chart of raw.visualizations) if (chart.type === "bar" || chart.type === "line") chart.bindings.values = ["revenue", "capacity"];
  });
});
test("ambiguous caller ID concatenations never resolve another component's details", async () => {
  await withSlide("native", "light", async page => {
    const details = page.locator("#component-foo-row-bar").getByRole("button", { name: "Details and source", exact: true });
    await details.click();
    assert((await page.locator("#detail-content").innerText()).includes("Only the text component owns these details."));
    assert(!(await page.locator("#detail-content").innerText()).includes("Quarter: Q1"));
    await page.keyboard.press("Escape");
    assert(await details.evaluate(e => e === document.activeElement));
    const row = page.getByRole("button", { name: "Row bar-details", exact: true });
    await row.click();
    assert((await page.locator("#detail-content").innerText()).includes("Quarter: Q1"));
    assert(!(await page.locator("#detail-content").innerText()).includes("Only the text component"));
    await page.keyboard.press("Escape");
    assert(await row.evaluate(e => e === document.activeElement));
    assert.equal(await row.getAttribute("aria-pressed"), "true");
    const ids = await page.locator("[id]").evaluateAll(nodes => nodes.map(n => n.id));
    assert.equal(new Set(ids).size, ids.length);
  }, raw => {
    const table = raw.content.find(c => c.kind === "table")!;
    table.id = "foo";
    raw.datasets[0].rows[0].id = "bar-details";
    raw.content = [table, { id: "foo-row-bar", kind: "text", title: "Text details", text: "Short.", details: "Only the text component owns these details.", sourceIds: [] }];
  });
});
