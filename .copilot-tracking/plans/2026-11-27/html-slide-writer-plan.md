<!-- markdownlint-disable-file -->
# RPI Plan: Interactive HTML slide writer A2A service

## Task Metadata

* Task ID: `html-slide-writer`
* Task slug: `html-slide-writer`
* Plan date: `2026-11-27`
* Invocation: standalone `/hve-core:rpi-implement` on 2026-11-30; full plan P04-P08 complete, including accepted RV-001 through RV-003. No active item.
* Resolved plan: `.copilot-tracking/plans/2026-11-27/html-slide-writer-plan.md`.
* Identity continuation: preserve the completed placeholder plan; continue its phases after `P03`, functional requirements after `FR-006`, non-functional requirements after `NFR-004`, and prior research decisions after `D7`.
* Downstream changes record: [.copilot-tracking/changes/2026-11-27/html-slide-writer-changes.md](../../changes/2026-11-27/html-slide-writer-changes.md); current implementation evidence.

## Executive Summary

Delivered a new independent TypeScript A2A service in [src/html-slide-writer](../../../src/html-slide-writer), leaving the existing router, builder placeholder and mock unchanged. A planner sends one slide-plan object; Azure OpenAI selects constrained components; trusted framework code produces a single portable interactive HTML slide and factual generation metadata.

The confirmed catalog covers text/bullets, KPIs, tables, bar/line/pie-donut/scatter charts, process/flow diagrams and images. Interactions are local presentation actions, not editing or live data exploration.

The framework profile is React server-rendered components, native browser controllers, modular ECharts SVG charts, Dagre graph layout and esbuild packaging. Five dependency-ordered phases establish the contract, generation, rendering, endpoint and verification.

Implementation and accepted-finding remediation are complete. The 2026-11-30 Review's three Medium defects are addressed: pre-provider feasibility, independent equal-label series identity and collision-free DOM detail targets. Final strict typecheck/build, eighteen Node tests, six offline Edge tests and seven unchanged-builder tests passed. The original review remains historical; its verdict is not rewritten. The earlier critique's full-raster correction remains resolved. Live Azure, an external producer, real AT and other browser engines remain unverified.

### What You May Not Know

* The existing builder is not a planner or generator. A new endpoint does not mean replacing it or adding a third route to the intent router.
* Offline chart interactions require embedded browser code, not only static SVG snapshots.
* Actual chart values and embedded image assets must come from the caller; metadata alone cannot produce factual visuals.
* Offline output has been tested with injected selection; no live Azure deployment was contacted.
* React creates initial semantic HTML; separate trusted controllers provide the interactions. Static markup is not hydrated, and the React server renderer is not shipped in the slide.
* The writer defines a new v1 contract, not verified compatibility with an upstream planner that does not exist yet.

## Phase Checklist

### After

```mermaid
flowchart LR
    accTitle: After: one planner request produces a contained interactive slide
    accDescr: A direct A2A caller invokes the writer, which validates its plan, selects components through Azure, renders a portable document, and returns it; tests check the independent package.
    caller["A2A caller"]
    subgraph writer["<code>src/html-slide-writer/</code><br/>new folder - P04, P05, P06, P07"]
        endpoint["<b>A2A endpoint</b><br/>accepts one plan<br/>new - P07"]
        contracts["<b>Contracts and settings</b><br/>bound input and configuration<br/>new - P04"]
        generation["<b>Generation pipeline</b><br/>selects validated references<br/>new - P05"]
        renderer["<b>React renderer and runtime</b><br/>embed controls and charts<br/>new - P06"]
    end
    azure["Configured Azure deployment"]
    html["Standalone HTML result"]
    subgraph verification["<code>src/html-slide-writer/tests/</code><br/>new folder - P08"]
        tests["<b>Contract and browser tests</b><br/>check real outputs<br/>new - P08"]
    end
    subgraph documentation["<code>README.md</code>"]
        docs["<b>Service documentation</b><br/>describes endpoint and limits<br/>changed - P08"]
    end
    caller -->|sends plan to| endpoint
    endpoint -->|validates with| contracts
    endpoint -->|calls| generation
    generation -->|requests component selection from| azure
    generation -->|calls| renderer
    renderer -->|writes| html
    tests -.->|exercise| endpoint
    tests -.->|inspect| html
    docs -.->|describes| endpoint
    classDef new stroke-dasharray: 6 4,stroke-width:2px
    classDef changed stroke-width:3px
    class writer,endpoint,contracts,generation,renderer,verification,tests new
    class docs changed
```

Key: arrows point from a part to what it uses; dotted arrows, tests and docs; dashed border, new; thick border, changed; each tag names the phases that make the change.

The endpoint (P07) validates against contracts/settings (P04) and invokes the generation pipeline (P05). That pipeline asks Azure for component references, passes validated references to the React renderer/runtime (P06), and returns the contained document through A2A. Tests and documentation (P08) establish observable behavior; no existing router connection is replaced, so no Before diagram is needed.

<!-- rpi:phase id=P04 -->
### [x] P04: Establish the independent package and planner contract

Goals:
* Give callers a documented, bounded v1 interface and implementers a separately buildable strict TypeScript application.

Dependencies:
* None.

Changes in the map: Contracts and settings.

<!-- rpi:task id=P04-T01 -->
#### [x] P04-T01: Establish package, schemas and representative plans

Goals:
* A caller can construct valid plans for every supported component category and receive precise validation failures for invalid ones.

Requirements:
* `FR-007`, `FR-008`, `FR-010`, `NFR-005`, `NFR-006`; research F4, F7, F10 and D4-D7.
* Contract: strict JSON root keys are `schemaVersion: "1.0"`, `requestId`, `slideId`, `storyline`, `canvas`, `theme`, `layoutPlan`, `content`, `datasets`, `visualizations`, `assets`. IDs are nonblank bounded strings. Reject unknown keys and unsupported versions.
* The following table is binding. Materialize discriminated Zod schemas and inferred TypeScript types from it; a canonical synthetic fixture per supported layout/catalog grouping is the future planner's integration example, not evidence of an existing producer.

| Field | Binding v1 shape and semantics |
|---|---|
| `storyline` | `{title, purpose, keyMessage}` supplied strings; title/key message render verbatim, purpose guides selection |
| `canvas` | `{width: 1280, height: 720}`; the v1 aspect ratio is fixed |
| `theme` | `"light"` or `"dark"`; trusted token catalog only |
| `layoutPlan` | `{allowedLayouts: LayoutId[], preferredLayout: LayoutId or null}`; unique nonempty allowed IDs from `"title-body"`, `"two-column"`, `"metrics-visual"`; preferred must be allowed |
| `content` | Union of blocks with common `{id, kind, title, details, sourceIds}`; `details` is string or null. Text adds `text`; bullets adds `items: string[]`; KPI adds caller-owned `value: string or finite number`, `unit`, `definition`; table adds `datasetId`, ordered `columns: string[]`; image adds `assetId`, `fit: "contain" or "cover"` |
| `datasets` | `{id, fields, rows, sources}`; fields have `{id, label, type: "string" or "number", unit: string or null}`; rows have stable `id` and `values` keyed exactly by field ID; sources have `{id, label}` and are display text, not navigation URLs |
| `visualizations` | Chart union `{id, type, title, description, datasetId, bindings, sourceIds}`; bar/line bindings `{category, values: fieldId[]}`, pie/donut `{category, value}`, scatter `{x, y}`. Diagram union `{id, type: "flow", title, description, nodes, edges, sourceIds}`, nodes `{id, label, details}`, edges `{id, from, to, label, details}`; details nullable |
| `assets` | `{id, mimeType, base64, width, height, alt, caption, sources}`; PNG/JPEG only; caption nullable; sources use `{id, label}`; image dimensions and type must match decoded bytes |

* Source references resolve from the plan's dataset/asset source catalog, with globally unique source IDs. All content blocks and visualizations are required; the model cannot silently omit, duplicate, summarize or replace them. Table columns and chart bindings must resolve and match field types.
* `RenderSpec` is a strict object containing `schemaVersion`, `layoutId`, `theme`, `components`; each component has `id`, `referenceId`, `slotId`, `emphasis: "normal" or "strong"`. Allowed slot IDs belong to the chosen trusted layout. It carries no replacement content, factual values, HTML, CSS, JavaScript or raw library options.

Details:
* New canonical package: `src/html-slide-writer`, package name `@deckatron/html-slide-writer`; ESM, NodeNext, ES2022, strict checks, declarations and `noEmitOnError`, following the sibling package.
* Canonical source targets: `contracts.ts`, `settings.ts`, `generator.ts`, `provider.ts`, `render.tsx`, `browser.ts`, `app.ts`, `executor.ts`, `server.ts`, `index.ts`; consolidate helpers within these until a real complexity boundary requires extraction. Layout/component catalogs can remain in renderer/contracts rather than one file per component.
* Package-owned manifests, lockfile, TypeScript configuration, build script, sample plans and notices are in scope. Use React/ReactDOM matching `19.3.1` as observed metadata baseline, plus pinned compatible OpenAI/Zod/ECharts/Dagre/esbuild versions from research after npm resolution. Keep SDK `1.3.0`. No root Node workspace, Python import or sibling runtime dependency.
* Infer public types from the schemas; use required nullable fields for model structured output. Export schemas/types and the injectable app/generator entry points. JSON examples are authored fixtures, not a second schema source.
* Build generated `dist/` and an embedded browser IIFE from canonical sources; do not hand-edit or commit generated bundles. Compile source and tests; no new lint framework solely for this package.

References:
* [src/deck-builder/package.json](../../../src/deck-builder/package.json) and [src/deck-builder/tsconfig.json](../../../src/deck-builder/tsconfig.json): independent package/build baseline.
* [.copilot-tracking/research/2026-11-25/html-slide-writer-research.md](../../research/2026-11-25/html-slide-writer-research.md): research F4, F7, F10; initial producer-contract gap.

Dependencies:
* None.

<!-- rpi:task id=P04-T02 -->
#### [x] P04-T02: Bound configuration, resources and input semantics

Goals:
* Discovery works without Azure credentials, while unsupported plans or resource use fail explicitly before a provider call.

Requirements:
* `FR-008`, `FR-010`, `NFR-006`, `NFR-007`, `NFR-009`; research F6-F8, F10-F11.
* Preserve the five `AZURE_OPENAI_*` names, environment-over-dotenv precedence, API version default `2024-10-21`, and seconds-based timeout default 60, valid range `(0, 600]`; convert explicitly to milliseconds. Validate configuration lazily for generation and never expose values.
* Use `HTML_SLIDE_WRITER_PORT`, default `8003`, bind `127.0.0.1`; integer ports 1-65535 only. Do not silently substitute another port on conflict.
* The initial resource profile in `NFR-006` is binding, not a measured capability. Validate global/local IDs, source references, dataset field/value types, finite values, chart semantics, graph endpoints and layout slot capacities before expensive work.
* Pie/donut reject negative values and zero-total data. Scatter preserves stable row IDs including coincident points. No aggregation, sampling, sorting, factual recalculation or automatic asset fetching.
* Validate PNG/JPEG actual MIME/signatures, dimensions, decoded byte size and bounded pixel count, then complete a successful raster decode before accepting the asset. A header or metadata parse alone is insufficient; corrupt/truncated pixel data must fail generation.

Details:
* Root `.env` loading follows the sibling `--env-file-if-exists=..\\..\\.env` launcher. Do not open or copy secret values into tests, documentation or logs.
* Select a compatible maintained full PNG/JPEG decoder, such as `sharp`, and pin after package metadata/type review. Apply compressed-byte, dimension and pixel guards before full decode where supported, enforce the decoder's pixel/allocation limit, and reject decoder warnings/errors that indicate incomplete/corrupt data. Never accept metadata parsing as proof of full validity.
* Test a valid-header/corrupt-body asset as well as valid PNG/JPEG, declared-dimension mismatch and over-limit dimensions. Keep original validated image bytes; no model-supplied transformations. Prohibit active SVG, URLs, paths and other MIME types.
* Semantic checks belong to shared contract validation, not duplicated in endpoint/provider/rendering. Unknown or invalid input yields the safe boundary error category defined in P07.
* Fixed conservative per-layout capacities may be lower than global limits and must be public contract errors. Required primary content is never truncated or hidden to make it fit; provided detail fields and complete tables can use accessible local disclosure/dialog surfaces.

References:
* [src/deck-router/src/deck_router/utils/settings.py](../../../src/deck-router/src/deck_router/utils/settings.py): actual Azure setting names, defaults and precedence.
* [.copilot-tracking/research/2026-11-25/html-slide-writer-research.md](../../research/2026-11-25/html-slide-writer-research.md): research F6-F8 and F10-F11; Azure and asset boundaries.

Dependencies:
* `P04-T01`.

<!-- rpi:phase id=P05 -->
### [x] P05: Generate a fact-preserving component specification

Goals:
* Convert a validated plan into a bounded, semantically checked render specification without granting the model code execution or factual authorship.

Dependencies:
* `P04`.

Changes in the map: Generation pipeline.

<!-- rpi:task id=P05-T01 -->
#### [x] P05-T01: Implement injectable Azure selection and result metadata

Goals:
* Valid model selections produce a traceable successful result; refusal, invalid selections, provider failures and deadlines remain safe explicit failures.

Requirements:
* `FR-009`, `FR-010`, `FR-012`, `NFR-005`, `NFR-007`, `NFR-009`; research F6-F8, F11.
* Explicit `AzureOpenAI` configuration with configured deployment as `model`, dated Chat Completions parsing and `zodResponseFormat`; no environment-name guessing or silent switch to Responses/v1.
* One provider call, `maxRetries: 0`, abort signal and remaining timeout from the generation deadline; no repair calls or static fallback masquerading as model output. Map refusal, missing parsed output, malformed schema and invalid reference/coverage/layout selections to safe failures.
* Bind selected theme/layout to caller constraints. Resolve every required content/visualization exactly once, verify finite layout geometry and allowed slot capacities, and ignore no unrecognized library options because none are accepted.
* Contract: successful `SlideResult` has exactly `schemaVersion: "1.0"`, `requestId`, `slideId`, `status: "succeeded"`, `document: {mediaType: "text/html", html}`, `metadata`.
* Metadata contains generator/schema/catalog/prompt/runtime versions, configured deployment, nullable reported model/provider request ID/actual token usage, start/end timestamps and duration, input/output SHA-256 digests, selected component/layout IDs, supported/emitted interactions, structured warnings, and named validation statuses `"passed"`, `"failed"` or `"not-run"`. Browser validation is `"not-run"` during normal generation; failed required generation checks never return a success result.
* Digest scope is unambiguous: normalized validated-plan UTF-8 bytes and returned HTML UTF-8 bytes; output metadata remains outside HTML to avoid self-referential hashing. Canonical serialization rules are shared and tested.

Details:
* Split provider I/O from the generation pipeline behind an injected typed interface. Default tests use deterministic fakes, including malformed, refused, delayed and abort-aware responses.
* Feed the minimum plan/reference/catalog context needed for presentation selection; treat all planner prose as data. Never include credentials or hidden reasoning in responses.
* Check the same deadline between synchronous stages and before publishing output. Bound concurrency and body/resources rather than claim a timer can preempt synchronous CPU work.
* Use trusted renderer output from P06 through a typed function boundary; this task can be developed with an injected renderer until P06 lands. No second fallback renderer.

References:
* [.copilot-tracking/research/2026-11-25/html-slide-writer-research.md](../../research/2026-11-25/html-slide-writer-research.md): research F6-F8, F11; C12-C13 and W22-W27.
* [src/deck-router/src/deck_router/utils/llm.py](../../../src/deck-router/src/deck_router/utils/llm.py): shared Azure intent/error conventions, not a TypeScript dependency.

Dependencies:
* `P04-T01`, `P04-T02`.

<!-- rpi:phase id=P06 -->
### [x] P06: Render a portable interactive slide

Goals:
* Produce readable single-slide HTML with native semantics, faithful charts/diagrams and presentation interactions that work offline by keyboard and pointer.

Dependencies:
* `P04`; provider access is not needed to build or test the renderer.

Changes in the map: React renderer and runtime.

<!-- rpi:task id=P06-T01 -->
#### [x] P06-T01: Render framework components, layouts and local assets

Goals:
* All required planner content has a semantic, theme-consistent representation, without model-authored markup or hidden fact changes.

Requirements:
* `FR-008`, `FR-010`, `FR-011`, `NFR-005`, `NFR-006`, `NFR-008`; research F7, F9-F11.
* Use React/ReactDOM server rendering for trusted title, text, bullet, KPI, table, image and diagram component markup. `renderToStaticMarkup` is not hydrated; React event handlers are not expected to survive rendering.
* Implement the three layout IDs from P04 with deterministic slot rules and content-capacity errors. Storyline title/key message and all required content/visualization references remain available without silent truncation/substitution.
* Dagre runs on the server; validate finite bounded geometry and render trusted SVG with a text relationship alternative. No graph-layout engine needs to ship in HTML.
* Native HTML controls supply selection/disclosure, table-row details, KPI definitions/sources, diagram node/edge inspection and image-enlargement dialog. Dialog has an accessible name, reachable close, Escape and focus restoration; enlarged images preserve source aspect ratio unless the plan explicitly requests cover/crop.
* Visible focus, meaningful labels, reading order, local reset, non-color selection cues and reduced-motion behavior apply to every emitted component.

Details:
* React escapes text/attributes but does not make arbitrary raw HTML, URL, CSS, SVG or script injection safe. Accept only trusted component props/tokens and validated data; avoid arbitrary `dangerouslySetInnerHTML` paths.
* Keep framework markup server-side and attach the trusted browser controller by stable data attributes after load; this deliberately avoids a hydration runtime or framework duplication in each slide.
* Initial themes use system fonts and trusted contrast-tested tokens; prohibit caller CSS, font URLs and external navigation. Detail text is caller-owned, never synthesized to fill a missing field.
* Keep tables semantic with headers and complete row access. Primary labels/body wrap within bounded layout slots; detail overlays/panels may scroll without making the slide canvas overflow.

References:
* [.copilot-tracking/research/2026-11-25/html-slide-writer-research.md](../../research/2026-11-25/html-slide-writer-research.md): research F7, F9-F11 and interaction table.
* [React server renderer reference](https://react.dev/reference/react-dom/server/renderToStaticMarkup): server-generated initial HTML and non-hydratable output limitation, verified during planning.

Dependencies:
* `P04-T01`, `P04-T02`.

<!-- rpi:task id=P06-T02 -->
#### [x] P06-T02: Package trusted charts and synchronized browser interactions

Goals:
* A copied HTML file renders every supported chart and local interaction with no source tree, server or network dependency.

Requirements:
* `FR-010`, `FR-011`, `FR-012`, `NFR-006`, `NFR-008`, `NFR-009`; research F9-F11.
* Selective `echarts/core` imports register BarChart, LineChart, PieChart, ScatterChart, SVGRenderer and the required grid/tooltip/legend/aria components. Construct narrowed `ComposeOption` values in trusted adapters; never pass model/planner options through.
* Bar/line permit item/series emphasis, value inspection and series legend toggles; pie/donut permit category emphasis/selection and legend toggles; scatter permits stable point selection and x/y inspection. Native controls provide equivalent actions plus complete accessible data tables.
* `dispatchAction` and controller state synchronize pointer, keyboard, detail surfaces and visibility. Use persistent native detail surfaces instead of hover-only tooltips; if richText tooltips are also emitted, they meet dismissal/hover/persistence behavior and Escape semantics.
* Use the pinned ECharts implementation's `aria.enabled`/`aria.label.description`; assert the resulting description in a browser. Aria does not replace keyboard controls.
* Build a classic-script IIFE with esbuild, no dynamic imports/chunks/CDNs. Inline trusted CSS/JS and validated raster assets, retain redistributed license notices and record actual embedded runtime versions/digests.
* Serialize all text/data for its actual HTML/attribute/SVG/raw-text context, including `</script`/`</style` delimiter probes. Restrictive CSP permits only packaged content: block fetch/connect, frames, objects, forms and external resources, use trusted script/style hashes, and prohibit `unsafe-eval`. No silent `unsafe-inline` policy relaxation.

Details:
* Disallow formatter code, raw HTML tooltip formatters, `extraCssText`, title links, external image URLs, transforms/regex, custom series functions and download/navigation toolbox features.
* Generate CSP hashes after the final inline script/style bytes are known. Any inline styling incompatibility must be resolved through trusted rendering/CSS changes or surfaced as a blocked compatibility issue, not broad policy weakening.
* Avoid embedding the original entire plan or unused datasets; emit only data actually needed by selected components, detail controls and accessibility alternatives.
* A host preview, if used, is script-enabled but sandboxed without `allow-same-origin`; document that network-blocking CSP remains necessary.

References:
* [.copilot-tracking/research/2026-11-25/html-slide-writer-research.md](../../research/2026-11-25/html-slide-writer-research.md): research F10-F11, W29-W45; ECharts/Dagre/bundle and CSP findings.

Dependencies:
* `P06-T01`.

<!-- rpi:phase id=P07 -->
### [x] P07: Expose the writer as its own A2A endpoint

Goals:
* A direct A2A caller can discover and invoke bounded generation, receive the result in context, and handle safe explicit errors without changing other services.

Dependencies:
* `P05`, `P06`.

Changes in the map: A2A endpoint.

<!-- rpi:task id=P07-T01 -->
#### [x] P07-T01: Wire transport, safe failures and lifecycle boundaries

Goals:
* Health, discovery and native A2A 1.0 requests work through actual HTTP with no false task/cancellation promises.

Requirements:
* `FR-007`, `FR-009`, `FR-012`, `FR-013`, `NFR-007`, `NFR-009`, `NFR-010`; research F4, F8.
* Separate injectable `createApp()` from listener; `GET /ping`, `GET /.well-known/agent-card.json`, `POST /` JSON-RPC `SendMessage`, same-origin advertised loopback interface; unique skill `write-html-slide`.
* Exactly one data part containing the v1 SlidePlan in a `ROLE_USER` Message, with optional text as non-authoritative context. Reject additional data/file parts and malformed/ambiguous inputs; direct data-only requests work. Structured input uses native SDK 1.0 union parts internally and native wire `data`, never legacy `kind` objects.
* Return one `ROLE_AGENT` Message containing one data part with SlideResult, preserving the incoming context ID when provided. Request/result IDs match the plan. No unsolicited file write or persistence.
* Explicitly reject streaming, `returnImmediately: true`, task operations/polling/cancel and push subscriptions. Card advertises no unsupported capability.
* Invalid input is a safe protocol invalid-params error. Known generation failures use a typed safe error category (`configuration`, `provider-unavailable`, `provider-output-invalid`, `deadline`, `render-failed`, `output-too-large`, `busy`), request correlation where validated, and fixed public messages; not a fake successful result.
* Prevent the SDK's default failed-task fallback from attaching input history/raw exceptions. Validate and catch/map failures at the request-handler boundary before they reach that fallback; unexpected errors log only a safe event/category and correlation, not raw request/provider objects.
* Enforce `NFR-006` body/concurrency limits before provider work, release the active slot on every terminal path, abort on disconnect/shutdown where supported, and never publish completion after abort/deadline.

Details:
* Follow SDK handler composition from the sibling app, but do not assume throwing inside an executor has safe wire behavior. Use an explicit boundary that owns awaiting generation and error mapping.
* Default concurrency is one active generation with no queue; a second concurrent request gets `busy`. This is a local development guard, not a production availability SLO.
* Body parse, too-large body and unsupported-method failures are included in HTTP tests; Express defaults must not disclose stack traces or echo assets.
* Keep the Python router untouched. Its text requirement and configured creator/editor selection still apply if a caller deliberately points an existing destination at this writer; this plan does not configure or advertise that as new routing.

References:
* [src/deck-builder/app.ts](../../../src/deck-builder/app.ts), [src/deck-builder/executor.ts](../../../src/deck-builder/executor.ts), [src/deck-builder/server.ts](../../../src/deck-builder/server.ts): transport composition, role/context and loopback patterns.
* [src/deck-router/src/deck_router/downstream.py](../../../src/deck-router/src/deck_router/downstream.py): same-origin discovery constraint; unchanged.
* [.copilot-tracking/research/2026-11-25/html-slide-writer-research.md](../../research/2026-11-25/html-slide-writer-research.md): research F8 and C13; error/task lifecycle boundary.

Dependencies:
* `P05-T01`, `P06-T02`.

<!-- rpi:phase id=P08 -->
### [x] P08: Verify real portable output and document service use

Goals:
* Provide reproducible evidence for supported behavior and limits, without claiming live provider, assistive-technology or browser coverage that did not run.

Dependencies:
* `P07`.

Changes in the map: Contract and browser tests; Service documentation.

<!-- rpi:task id=P08-T01 -->
#### [x] P08-T01: Verify contract, provider and endpoint behavior

Goals:
* Focused tests catch factual mutation, invalid references, unsafe failures and transport regressions using no paid calls.

Requirements:
* `FR-007`, `FR-008`, `FR-009`, `FR-010`, `FR-012`, `FR-013`, `NFR-005`, `NFR-006`, `NFR-007`, `NFR-009`, `NFR-010`.
* Implement the locked test ownership/budget below. Test boundary and over-boundary values rather than constants alone, exact result/failure shapes and real SDK wire envelopes through ephemeral listeners.
* Cover invalid version/roles/parts/IDs/sources/types/rows/assets, missing values, negative/zero-total pie, coincident scatter IDs, invalid graph edges, every unsupported capability, provider refusal/malformed output/timeouts, content coverage, configuration precedence/unit conversion, resource caps, busy-slot release and safe handling of unexpected exceptions.
* Use injected providers/renderers/clocks where necessary; no `.env` reads or networked model calls in default tests. Token usage absent remains null; ordinary generation browser status remains `not-run`.
* The smallest package checks pass: `npm run typecheck`, `npm test` (build plus Node tests); smoke discovery without Azure credentials. Preserve sibling behavior with its existing `npm test`; no unrelated Python/full-suite escalation absent a targeted regression.

Details:
* Use Node's test runner and actual ephemeral HTTP listeners, following sibling tests. Build/generation artifacts in tests use specific isolated temporary directories and are cleaned up.
* Node/npm commands run in PowerShell with a process-local PATH containing `C:\Users\nikrishna\AppData\Local\fnm_multishells\17720_1795610232625` and its `npm.cmd`; if that transient path expires, find an installed compatible Node and record the actual executable rather than mutate global PATH or install blindly.
* New package dependencies may be restored after its manifest exists; do not install packages merely for this planning phase.

References:
* [src/deck-builder/tests/placeholder.test.ts](../../../src/deck-builder/tests/placeholder.test.ts): existing semantic wire, listener cleanup and root dotenv startup tests.
* [.copilot-tracking/research/2026-11-25/html-slide-writer-research.md](../../research/2026-11-25/html-slide-writer-research.md): implementation validation requirements and untested evidence boundaries.

Dependencies:
* `P07-T01`.

<!-- rpi:task id=P08-T02 -->
#### [x] P08-T02: Verify isolated browser interactions and publish usage guidance

Goals:
* An implementer and caller can reproduce offline use, understand the endpoint contract and see exactly which browser/model claims are supported.

Requirements:
* `FR-011`, `FR-012`, `FR-013`, `NFR-006`, `NFR-008`, `NFR-009`, `NFR-010`.
* `npm run test:browser` uses Playwright against installed Edge, copies generated HTML alone outside the source tree, disables network, monitors attempted external requests, and fails on unexpected page/console/CSP errors.
* Exercise all component categories across the canonical fixture set, both themes, pointer/keyboard equivalent selection/details, legend synchronization, reset, image-dialog Escape/focus return, graph relationships, numeric/units fidelity, stable scatter IDs, chart accessible descriptions and reduced motion.
* At 1280x720 assert no primary-content clipping/overflow; include long-label and dense-valid-content fixtures, visible focus, contrast and non-color state cues. Test source-tree independence and final HTML byte size, not only bundle size.
* Default tests contact no real Azure endpoint. An explicit opt-in smoke can record actual model/schema capability and timings with synthetic input; do not require a paid call for local completion or report it passed when skipped.
* Update root README with the new service's location/start/discovery/send commands, new package README with exact v1 schema/examples/limits/error categories/tooling/offline behavior, and relevant license notices. Preserve existing unrelated stale documentation.
* Record actual pass/fail/skipped/unavailable results in the implementation changes record. Browser tests do not establish full WCAG/AT conformance; screen-reader testing remains explicitly not run unless performed.

Details:
* Use the installed `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` via Playwright's Edge channel or explicit executable; it was found during planning, not launched or tested. No automatic browser download is needed when it works.
* A development Playwright dependency is justified by the required offline interaction evidence; no new test service, UI preview product or root test framework is required.
* If browser/runtime/CSP cannot satisfy the contract, stop affected completion with concrete failure evidence. Do not replace real behavior checks with regex/static scans.
* Public docs are self-contained and do not link internal tracking. A README example sends the actual native A2A data envelope and includes optional routing text only when explaining the unchanged router limitation.

References:
* [README.md](../../../README.md): append only directly related service/configuration usage.
* [.copilot-tracking/research/2026-11-25/html-slide-writer-research.md](../../research/2026-11-25/html-slide-writer-research.md): research F9-F11; browser/CSP and method-adequacy limits.

Dependencies:
* `P08-T01`.

## User Decisions and Requirements

### Confirmed User Direction

* On 2026-11-30, implement all three accepted routes in [.copilot-tracking/reviews/logs/2026-11-30/html-slide-writer-review.md](../../reviews/logs/2026-11-30/html-slide-writer-review.md): RV-001 feasibility before any provider call, RV-002 independent series identity with duplicate labels, RV-003 collision-free generated detail targets. No scope or architecture expansion; historical Review stays unchanged.

* Add the HTML writer as a new A2A endpoint under `src`; use JavaScript frameworks and visualization tools to build slides (current invocation).
* Use TypeScript and keep the application self-contained, separately runnable and separately buildable.
* Accept planner storyline, content, layout, dataset metadata and visualization intent; return contained HTML/CSS/JavaScript with generation metadata.
* Use the confirmed hybrid: Azure OpenAI selects constrained components, not arbitrary generated code, reusing root `.env` Azure configuration.
* One request produces one standalone HTML slide.
* Support every category selected in research `D6`, with presentation-only tooltips, highlights/selections, legend toggles, keyboard detail reveals and diagram/image inspection (`D7`).
* Use PowerShell for Node/npm and the supplied fnm executable when available; use a process-local PATH rather than change the machine.
* Preserve the existing placeholder, Python router and mock.

### Planning Decisions and Feedback

| Group | Decision or feedback item | Status | Owner | Rationale or input needed | Evidence | Planning impact |
|---|---|---|---|---|---|---|
| D8 | Add a sibling A2A service rather than change router dispatch | Confirmed | User | Current request says new endpoint; no routing integration requested | User invocation; research F4, F8 | New service and direct A2A tests; existing services remain unchanged |
| D9 | Framework/tooling profile | Resolved engineering choice | Planner | User requested JS frameworks; React server components build native semantic markup, ECharts supplies interactive charts, Dagre layout runs server-side, esbuild embeds only trusted controllers/chart runtime. No hydration or arbitrary code | research F9-F11; React official static-markup reference; npm React/ReactDOM `19.3.1` metadata checked 2026-11-27 | P04-T01, P06-T01, P06-T02; no user scope change |
| D10 | Bounded local synchronous v1 | Resolved engineering choice | Planner | Research F8 supports one Message; fixed resource/capacity limits, one active request, no SDK retries, explicit failures and deadline instead of pretending task support | research F6-F8; current local-only app pattern | P04-T02, P05-T01, P07-T01; no production timing or scalability promise |
| D11 | New producer contract and examples | Resolved boundary | Planner | No upstream planner exists; publish writer-owned strict v1 examples now, defer a real planner adapter until producer evidence exists | research F4, F7 | P04-T01, P08-T02; no unsupported integration claim |

Decision participation is `user-owned`, from standalone planning. Apply confirmed direction without asking for acknowledgment. Ask only if a remaining significant choice cannot be responsibly supported by evidence.

No unresolved material user-owned group remains. D9-D11 are ordinary implementation choices within confirmed scope, not user answers or approval of a new feature.

## Planning Readiness and Next Step

| Field | Record |
|---|---|
| Planning execution and readiness | Complete; Ready for full-plan implementation P04-P08 |
| Decision participation | user-owned; standalone |
| Blockers | None; live Azure, external producer, multi-engine and AT evidence limits are explicit residual boundaries |
| Latest critique | [.copilot-tracking/reviews/plans/2026-11-27/html-slide-writer-plan-critique.md](../../reviews/plans/2026-11-27/html-slide-writer-plan-critique.md); execution Complete, original verdict Revise, PC-001 resolved by direct correction |
| Relevant research | [.copilot-tracking/research/2026-11-25/html-slide-writer-research.md](../../research/2026-11-25/html-slide-writer-research.md) |
| Plan | `.copilot-tracking/plans/2026-11-27/html-slide-writer-plan.md` |
| Changes-record role | [.copilot-tracking/changes/2026-11-27/html-slide-writer-changes.md](../../changes/2026-11-27/html-slide-writer-changes.md) holds completed implementation and validation evidence |
| Continuation owner | user |
| Required gates or confirmations | Task-local contracts/test ownership locked; critique complete and finding resolved; no additional user confirmation required |
| Next action | Full plan and accepted findings complete; optional user invocation `/hve-core:rpi-review`, no automatic or mandatory review |

## Goals

* A caller can discover and invoke a new service to transform one valid plan into one portable interactive HTML slide.
* Supplied facts, values, units, sources and visual semantics survive model component selection unchanged.
* Failures and unperformed validation are explicit; no fake successful output or secret disclosure.

## Scope and Non-Goals

### In Scope

* New TypeScript application, provider adapter, versioned data contracts, framework components, chart/diagram tools, trusted interactive browser bundle, A2A boundary, fixtures, tests and directly related documentation.

### Non-Goals

* Planner implementation, PPTX generation/editing, deck assembly, router policy changes, a slide editor, cross-filtering, remote asset acquisition, production hosting/auth infrastructure, paid model calls without separate opt-in, or source implementation during planning.

## Functional Requirements

* `FR-007`: A new independent writer is discoverable and callable over native A2A 1.0; one user data part carries one v1 plan and the synchronous result preserves context and correlation.
* `FR-008`: Strict input and semantic validation preserve caller text, values, units, source references, required coverage, layout constraints and requested visual semantics; unknown/missing references or data fail explicitly.
* `FR-009`: Configured Azure OpenAI selects only allowed render-component references through structured output; invalid/refused/failed selections do not generate success-shaped fallbacks.
* `FR-010`: Render text, bullets, KPIs, semantic tables, bar/line/pie/donut/scatter charts, directed flow diagrams and embedded PNG/JPEG images from authoritative input. A slide need not contain every category.
* `FR-011`: Every emitted category supports the presentation interactions specified in research F10, with native keyboard equivalents, consistent selected/visible state and local reset; no editing, saving, filters or cross-drilldown.
* `FR-012`: Successful output is one complete `text/html` document with embedded CSS/JS/assets and factual metadata; no secrets, invented metrics, unused datasets or unperformed validation claims.
* `FR-013`: Existing services retain behavior; public examples explain independent setup, exact contract/errors, local operating limits and offline use without implying new router dispatch.

## Non-Functional Requirements

* `NFR-005`: Strict TypeScript source/test typecheck and package build pass, generated assets are reproducible from checked-in canonical sources and a lockfile, and exported public schemas/types agree.
* `NFR-006`: Resource guards enforce this initial local profile before/after relevant stages. These are engineering limits, not measured throughput claims:
  * JSON HTTP body <= 5 MiB, final HTML UTF-8 bytes <= 8 MiB; measure actual final HTML including base64/runtime/notices.
  * One slide, 1280x720; at most 6 content-plus-visualization components and 4 datasets, each with <= 8 fields and <= 200 rows; a table-bound dataset has <= 12 rows and <= 6 displayed columns.
  * Pie/donut <= 20 categories; scatter <= 200 points; flow <= 12 nodes and 20 edges with bounded unique labels/IDs.
  * At most 2 raster assets, <= 1 MiB base64-decoded compressed image bytes each, width/height 1-4096 and <= 8 megapixels; declared size/dimensions must match bytes and a complete pixel decode must succeed under the decoder's enforced pixel limit. Apply byte/dimension/pixel guards before full decode; do not claim those guards bound the decoder's entire process-memory footprint.
  * IDs <= 128 characters; primary body/bullet prose <= 1200 characters total, storyline title <= 160, key message <= 240, purpose <= 500; labels <= 80 and detail/source display strings <= 1000 characters each. Text over a limit is an error, never truncated.
  * Per-layout fit rules can conservatively reject otherwise globally valid input with a named capacity error; all declared limits have boundary/over-boundary tests. Dataset labels skipped for axis density remain available intact in native data views; no values are discarded.
* `NFR-007`: One active generation, no queue and no implicit retries. Provider timeout equals remaining configured generation budget, aborts on expiry/disconnect where supported; no success publishes after deadline. Deterministic fake-provider deadline/busy/slot-release tests pass. Default budget 60 seconds comes from existing Azure timeout, not a latency SLO.
* `NFR-008`: Copied HTML works offline in installed Edge with zero attempted external resource requests and no unexpected console/page/CSP errors; primary content does not clip at the declared canvas across the fixture set/both themes. Keyboard interaction/focus/reset/reduced-motion, semantic alternatives and measured theme contrast (normal text >= 4.5:1, large text and non-text controls >= 3:1) pass. This is scoped verification, not full accessibility certification.
* `NFR-009`: No model-authored code, arbitrary markup/style/options, implicit external asset I/O, unsafe eval, credential exposure or raw provider/input exception leakage. Context-specific serialization and strict CSP pass actual browser delimiter/injection probes; default test suite makes zero paid/external provider calls.
* `NFR-010`: Existing sibling TypeScript tests pass unchanged; no modifications to router, mock or builder behavior. Test servers/processes use ephemeral ports, clean up only owned resources and do not disrupt shared services.

### Locked Test Ownership and Validation Evidence

* Test owner: new package tests maintained by the implementer of P08; package source tasks may add their focused tests earlier but completion evidence is reconciled by P08.
* Exact removals: none. Existing tests are not relocated, rewritten or deleted.
* Maximum additions: five new test source files and 32 named top-level test blocks, with data-driven cases for equivalent failures; up to six canonical JSON slide fixtures. Do not chase generic coverage or add a new assertion for every schema constant.
* Canonical tests: `tests/contracts.test.ts` (schema/semantic/resource/image boundaries, including full-decode rejection of a valid-header/corrupt-body raster), `tests/provider.test.ts` (Azure settings, selection/failure/deadline/metadata), `tests/render.test.ts` (factual HTML/options/serialization/bundle), `tests/a2a.test.ts` (real wire/safe error/lifecycle), `tests/browser.test.ts` (real offline output, interactions and layout).
* Canonical browser fixtures group native content, bar/line, pie/donut, scatter, flow and images; generate long/dense/boundary variants from those fixtures inside tests. No real business/customer data.
* Canonical build inputs: package TypeScript/TSX/browser source, CSS tokens, fixtures, package manifest/lockfile and build configuration. Generated targets: `dist/` declarations/server/test JavaScript plus bundled IIFE data; test HTML/screenshots/reports are temporary evidence, not authored sources or golden snapshots.
* Semantic coverage: real numbers/units/source text, complete required references, chart/interaction state, graph relationships, image dimensions/focus, response/error shape and byte/resource caps.
* Regression coverage: sibling builder `npm test` unchanged, own health/card startup without Azure, native SDK wire shape/context, settings precedence. Do not run unrelated Python/full suites unless a targeted failure implicates them.
* Required command evidence: new package `npm run typecheck`, `npm test`, `npm run test:browser`; sibling `npm test`. Record command, actual executable/browser, result and relevant fixture behavior in changes evidence; no invented timings or live-model results.
* Validation labels in result metadata describe checks run for that request only. Later package/browser test success does not retroactively label every generated document browser-validated.

## Risks and Open Questions

| Priority | Type | Risk, question, or planning item | Affected work | Impact | Smallest action or evidence needed | Owner |
|---|---|---|---|---|---|---|
| High | Accepted integration boundary | No actual upstream producer exists | P04-T01, P08-T02 | External producer may need an adapter | Publish new writer-owned v1 schemas/examples; future producer owner validates an actual fixture before claiming integration | Implementer/future planner owner |
| Medium | Implementation risk | Pinned ECharts may need trusted CSS changes under strict CSP | P06-T02, P08-T02 | Portable output might fail browser checks | Test actual generated HTML and fix trusted CSS; do not weaken CSP silently | Implementer |
| Medium | Accepted verification boundary | Live Azure deployment capability unverified | P05-T01, P08-T02 | Configured deployment may reject structured output | Fake-provider tests mandatory; live synthetic smoke only with opt-in, record skipped otherwise | Implementer/user for opt-in |
| Medium | Implementation risk | Allowed input may not fit a layout even below global resource caps | P04-T02, P06-T01, P08-T02 | Content could clip | Public conservative per-layout limits, explicit overflow/capacity errors, long-label/dense browser fixtures; no hidden truncation | Implementer |
| Medium | Accepted evidence limit | Real AT and multiple browser engines not tested by default | P08-T02 | No blanket accessibility/cross-browser guarantee | Keyboard/semantics/contrast checks in Edge; report remaining coverage honestly | Implementer |
| Low | Accepted preview limit | Mermaid diagram and RPI canvas not rendered during planning | Plan-wide | Visual legibility not exercised | Structural map self-check performed; no RPI state exists for this standalone invocation, so do not open a sample canvas as live task state | Planner |

## Dependencies

* Completed research F4-F11; existing independent TypeScript SDK/Express pattern.
* Node/npm and an available browser for implementation verification, not planning execution.
* Independent npm resolution/lockfile for SDK `1.3.0`, Express, TypeScript, React/ReactDOM, OpenAI, Zod, ECharts, Dagre, esbuild, a bounded full PNG/JPEG decoder, Playwright and needed declarations. Runtime/provider packages remain in this package, not the Python workspace.
* Research package metadata are compatibility candidates, not an installed dependency proof. Resolve compatible versions, honor licenses and build/test before claiming compatibility.

## Sources

* [.copilot-tracking/research/2026-11-25/html-slide-writer-research.md](../../research/2026-11-25/html-slide-writer-research.md): confirmed choices, current source contracts and public API evidence.
* [src/deck-builder/package.json](../../../src/deck-builder/package.json), [src/deck-builder/tsconfig.json](../../../src/deck-builder/tsconfig.json), [src/deck-builder/app.ts](../../../src/deck-builder/app.ts): independent strict TypeScript and A2A conventions.
* Business-source quick search: `git ls-files '*.md' '*adr-config*'` across committed repository paths; inspected inventory for HTML/slide/writer, `brd_id`, `prd_id` and ADR candidates. No relevant BRD, PRD, ADR or `.adr-config.yml` found; no business sources supplied. Plan-local FR/NFR IDs are not business-source citations.
* Extensions selected: `rpi-plan` contract; tracking location/format, Markdown/writing and licensing instructions; previously loaded `hve-slides` and `accessibility` guidance for offline packaging and method adequacy only.
* Extensions not selected: backlog/requirements-authoring/ADR workflows (no tracker or business document requested), performance SLO/load and security planners (no separate assessment requested), full slide authoring (no deck requested). No implementation or research rerun is authorized by extension guidance.
* [React server-rendering reference](https://react.dev/reference/react-dom/server/renderToStaticMarkup): verified the selected API and non-hydration boundary; paraphrased, no copied documentation.
* `npm view react version engines --json` and `npm view react-dom version peerDependencies engines --json` through the supplied PowerShell Node/npm path on 2026-11-27: matching `19.3.1` package metadata. No dependency installed; not a runtime proof.
* Installed Edge executable found on 2026-11-27; browser readiness and CSP remain P08 checks.

## Critique Disposition

* Critique setting and provenance: `standard`; skill default, no user exclusion.
* Critique status: `Complete`.
* Output: [.copilot-tracking/reviews/plans/2026-11-27/html-slide-writer-plan-critique.md](../../reviews/plans/2026-11-27/html-slide-writer-plan-critique.md).
* Latest verdict: `Revise`; Critical 0, High 0, Medium 1, Low 0. Direct assessment, no subagents.
* Earlier critiques: none for this work; placeholder critique is unrelated.
* Boundary: complete P04-P08 plan, FR-007 through FR-013 and NFR-005 through NFR-010; test ownership/removals/budget and canonical/generated targets locked above. Evidence: research F4-F11/D4-D7 and task-linked source files; user direction is authoritative.
* Execution direction: assess in the current planning context without subagents, consistent with the default direct-work preference and a bounded evidence set. Do not wrap in an agent or rerun research. No effort override requested.
* Limitations: no implementation/runtime proof expected at planning; no Mermaid preview or live RPI canvas state.

| Critique run and finding | Disposition | Action owner | Exact resolving evidence | Decision route | Plan response or residual risk |
|---|---|---|---|---|---|
| Initial PC-001 | resolved | Planner | P04-T02 requires bounded full decode, rejects corrupt pixel data and assigns the focused test; NFR-006 caps compressed bytes/dimensions/decoder pixels; Locked Test Ownership assigns corrupt-body rejection to contracts tests | Direct correction within existing asset-validity requirement; no user scope change | Replaced metadata-only parser allowance with a maintained complete decoder; original critique verdict is preserved, no second critique required |

## Artifact Self-Check

* [x] Reader-first section ordering, task identity, confirmed user direction and user-owned decision provenance recorded.
* [x] Every phase/task has its required labeled blocks and dependency-ready outcome; all requirement IDs have task coverage.
* [x] Scope, non-goals, failure behavior, provider boundary, frameworks, canonical/generated targets and bounded verification ownership are explicit.
* [x] Greenfield After map uses active arrows, at most ten parts/four boxes, border marks and current phase tags. No replaced connection requires Before.
* [x] Existing references use artifact-relative destinations; proposed files remain code spans. Business-source quick search recorded without invented citations.
* [x] All implementation markers reflect completed accepted findings and final validation; historical review evidence is preserved. Follow-up items do not count as active completion.
* [x] Standard critique result exists and every finding has a recorded disposition.
* [x] Executive summary, readiness, risks and handoff synchronized with completed implementation; historical critique remains unchanged.
* Preview limitation: map structure checked; light/dark Mermaid rendering not checked. Canvas requires live RPI session state, unavailable for this standalone invocation.

## Follow-Up Items

* None.

## Handoff

* Full-plan P04-P08 implementation is Complete, including accepted RV-001 through RV-003.
* All eight tasks and five phases have final validation evidence in [.copilot-tracking/changes/2026-11-27/html-slide-writer-changes.md](../../changes/2026-11-27/html-slide-writer-changes.md): typecheck/build, eighteen Node, six Edge and seven unchanged-builder tests.
* Review readiness: Ready; optional user command `/hve-core:rpi-review`. No remaining active marker, blocker, follow-up item or pending user decision. Do not start a new review automatically or alter the completed historical review.
* Critique execution is Complete; original verdict Revise, sole Medium finding resolved. No Critical/High findings, no significant user decision or architecture/scope expansion from critique.
* No automatic peer-phase transition. Live provider opt-in, real producer integration and broader AT/browser testing remain explicit evidence boundaries rather than blockers or success claims.
