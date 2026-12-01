---
title: HTML slide writer
description: Independent TypeScript A2A service for portable interactive HTML slides
---

## Generate one slide

This package accepts a planner-owned slide plan and returns one contained
HTML/CSS/JavaScript document with generation metadata. Azure OpenAI selects
layout/component references through structured output. Trusted React components
render the supplied facts; the model cannot author code, replace values or omit
required components.

It is independent of the router, builder placeholder and Python workspace.
There is no planner, PPTX generator, deck assembly or editor in this package.

## Install and start

Requires Node.js 22.9+ and npm. Use a supported Node LTS release.
Run in PowerShell from the repository root:

```powershell
npm.cmd --prefix src\html-slide-writer ci
npm.cmd --prefix src\html-slide-writer run typecheck
npm.cmd --prefix src\html-slide-writer run build
npm.cmd --prefix src\html-slide-writer start
```

The listener binds only to `127.0.0.1`, default port `8003`.
Stop it with `Ctrl+C`. Invalid ports and port conflicts fail rather than selecting
a different port. `npm start` loads the common root `.env`, if present;
process-environment values take precedence. No package-local dotenv is needed.
Health and discovery work without Azure configuration.

| Setting                     | Default      | Meaning                                      |
|-----------------------------|--------------|----------------------------------------------|
| `HTML_SLIDE_WRITER_PORT`     | `8003`       | Integer listener port, 1-65535                |
| `AZURE_OPENAI_ENDPOINT`      | Required     | HTTPS resource root or Foundry `/openai/v1/` endpoint |
| `AZURE_OPENAI_API_KEY`       | Required     | Credential, never returned or logged          |
| `AZURE_OPENAI_DEPLOYMENT`    | Required     | Deployment supporting structured output       |
| `AZURE_OPENAI_API_VERSION`   | `2024-10-21` | Dated API version for resource-root endpoints; unused for v1 |
| `AZURE_OPENAI_TIMEOUT`       | `60`         | Generation budget in seconds, greater than 0 and at most 600 |

Endpoints must not contain credentials, query strings or fragments.
Resource-root endpoints use `AzureOpenAI` with the dated API. Endpoints ending
in `/openai/v1` (with or without a trailing slash) use `OpenAI` with that
`baseURL`, including Foundry `services.ai.azure.com` endpoints. No `api-version`
is sent for v1; `AZURE_OPENAI_API_VERSION` can be omitted there. The deployment
must support Chat Completions with structured output; the adapter does not
switch to the Responses API automatically.

Both clients use `chat.completions.parse` with `zodResponseFormat`, one call and
zero retries. Azure receives its supported schema subset; the full ID and
component-count constraints are enforced locally before accepting the result.
No fallback renderer or repair/model call is made.
The budget is checked between stages and aborts asynchronous work. A timer does
not preempt synchronous rendering or native raster decoding.

## Discover and send through A2A

The public endpoints are `GET /ping`, `GET /.well-known/agent-card.json` and
JSON-RPC `POST /`. The unique skill is `write-html-slide`.
Use native A2A 1.0 `SendMessage` and the `A2A-Version: 1.0` header.

```powershell
Invoke-RestMethod http://127.0.0.1:8003/ping
Invoke-RestMethod http://127.0.0.1:8003/.well-known/agent-card.json
```

The following request calls your configured Azure deployment and may incur cost.
Run from the repository root after configuring the required Azure settings:

```powershell
$plan = Get-Content -Raw src\html-slide-writer\examples\scatter.json | ConvertFrom-Json
$body = @{
  jsonrpc = "2.0"
  id = "write-1"
  method = "SendMessage"
  params = @{
    message = @{
      messageId = "planner-message-1"
      contextId = "presentation-1"
      role = "ROLE_USER"
      parts = @(@{ data = $plan })
    }
  }
} | ConvertTo-Json -Depth 100 -Compress
$response = Invoke-RestMethod -Uri http://127.0.0.1:8003/ -Method Post `
  -Headers @{ "A2A-Version" = "1.0" } -ContentType "application/json" `
  -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 90
$slide = $response.result.message.parts[0].data
if ($null -eq $slide -or $slide.status -ne "succeeded") {
  throw ($response | ConvertTo-Json -Depth 100)
}
[IO.File]::WriteAllText(
  (Join-Path $PWD "slide.html"), $slide.document.html,
  [Text.UTF8Encoding]::new($false)
)
```

The service does not write files; the example explicitly saves the returned HTML
on the caller's behalf. Copy that HTML file alone to another directory and open
it in Edge. No source tree, running server, npm package or network is needed.

Exactly one `data` part is required. Additional text is permitted but is
non-authoritative and ignored for generation. File/URL/raw parts, additional
data parts, non-user roles and task-associated requests are rejected.
The response is one `ROLE_AGENT` Message with one `data` part at
`result.message.parts[0].data`. Incoming context is preserved, or a context ID
is created when absent. Do not use legacy `kind` part objects.

Streaming, nonblocking `returnImmediately`, task polling/listing/cancellation,
subscriptions and push notifications are unsupported. One active generation
is allowed per app, with no queue. Disconnect and shutdown signal cancellation;
an aborted generation cannot publish success.

## Strict v1 plan contract

[contracts.ts](contracts.ts) exports the authoritative `SlidePlanSchema`,
`RenderSpecSchema`, inferred TypeScript types and semantic validators.
All root and nested objects reject unknown keys. Required nullable properties
must be supplied as `null` when absent. IDs are trimmed ASCII tokens matching
`[A-Za-z0-9][A-Za-z0-9_.-]*`, at most 128 characters.

| Root key         | Shape                                                                  |
|------------------|------------------------------------------------------------------------|
| `schemaVersion`  | Exactly `"1.0"`                                                        |
| `requestId`      | Caller request token                                                   |
| `slideId`        | Caller slide token                                                     |
| `storyline`      | `{title, purpose, keyMessage}` strings                                  |
| `canvas`         | Exactly `{width: 1280, height: 720}`                                    |
| `theme`          | `"light"` or `"dark"`                                                  |
| `layoutPlan`     | `{allowedLayouts, preferredLayout}`; preference is allowed ID or `null` |
| `content`        | Required content blocks, union described below                         |
| `datasets`       | `{id, fields, rows, sources}` objects                                   |
| `visualizations` | Required chart/flow objects, union described below                     |
| `assets`         | Embedded raster objects described below                               |

Every content block has `{id, kind, title, details, sourceIds}`.
`details` is a string or `null`; `sourceIds` is an array.
The additional fields by `kind` are:

* `text`: `text` string
* `bullets`: `items` array of nonempty strings
* `kpi`: caller `value` string or finite number, nullable `unit`, `definition` string
* `table`: `datasetId`, ordered `columns` field IDs
* `image`: `assetId`, `fit` of `"contain"` or explicit `"cover"`

Dataset fields have `{id, label, type, unit}`. Types are `"string"` or
`"number"`; units are strings or `null`. Rows have `{id, values}` with exactly
the declared field keys and matching values. All numeric values must be finite.
String dataset values are at most 80 characters. Sources have `{id, label}`;
they are display text, not navigation links.

Charts have `{id, type, title, description, datasetId, bindings, sourceIds}`:

* `bar` and `line`: bindings `{category, values}`; category is a string field,
  values is an array of unique numeric field IDs
* `pie` and `donut`: bindings `{category, value}`; unique category strings and
  nonnegative numeric values with a positive total
* `scatter`: bindings `{x, y}`; both numeric, retaining every stable row ID,
  including coincident points

Flows have `{id, type: "flow", title, description, nodes, edges, sourceIds}`.
Nodes have `{id, label, details}`. Edges have
`{id, from, to, label, details}` and resolve existing nodes. Details are nullable.

Assets have `{id, mimeType, base64, width, height, alt, caption, sources}`.
Only PNG/JPEG bytes are accepted. Declared MIME/dimensions must match a complete
successful raster decode; corrupt/truncated bodies fail. Caption is nullable.
SVG, remote URLs, local paths and asset fetching are prohibited.

Content/visualization/dataset/asset IDs are globally unique.
Source IDs are globally unique across dataset/asset source catalogs.
All references must resolve. Every content block and visualization is required
exactly once; no sampling, aggregation, sorting or synthesized facts occurs.
Unused datasets/assets are not embedded in the slide.

### Canonical synthetic examples

* [examples/native.json](examples/native.json): text, bullets, KPI and semantic table
* [examples/bar-line.json](examples/bar-line.json): categorical numeric series
* [examples/pie-donut.json](examples/pie-donut.json): categorical proportions
* [examples/scatter.json](examples/scatter.json): coincident point identities and units
* [examples/flow.json](examples/flow.json): nodes and directed relationships
* [examples/images.json](examples/images.json): fully decodable PNG and JPEG

These are writer-owned integration examples, not evidence of a working external
planner. The model returns only `{schemaVersion, layoutId, theme, components}`;
components have `{id, referenceId, slotId, emphasis}`. No HTML, CSS, code,
factual values or raw chart options are accepted in that selection.

## Resource and fit limits

* HTTP JSON body at most 5 MiB, including envelope/text; final HTML UTF-8 at most 8 MiB
* At most 6 required components, 4 datasets, 8 fields and 200 rows per dataset
* Tables at most 12 rows and 6 displayed columns
* Pie/donut at most 20 categories; scatter at most 200 points
* Flow at most 12 nodes and 20 edges
* At most 2 images, each at most 1 MiB decoded compressed bytes, 4096 pixels per
  dimension and 8 million pixels; Sharp also enforces the pixel cap during decode
* Primary text/bullet prose at most 1200 characters total; title at most 160,
  key message 240, purpose 500, labels/units 80 and details/source labels 1000

Global limits do not promise that every combination fits every layout.
`title-body` permits at most 2 components; `two-column` at most 6;
`metrics-visual` at most 3, with slot `s1` tall and other slots short.
Slots `s1` through `sN` are unique and gapless.
Preferred layout is nonbinding but must belong to the allowed set. Before
provider selection, generation rejects plans with no feasible allowed layout
and slot assignment, including over-height headers or primary content.
Azure receives only feasible allowed layouts; a preferred layout is offered
only when feasible. The final selected slot assignment is checked again.

The conservative fit validator rejects charts/flows in short cells and
tables/images in the shortest cells. It estimates wrapped prose at 36
characters per line, title/control overhead, KPI/caption size, table height
from row count, chart legend wrapping, and combined title/key-message height
against the 108px header. Oversized content fails explicitly rather than
being truncated to make a slide fit. Complete data and longer detail fields
remain available through local dialog surfaces. Axis-density label omission
does not discard the full labels in those native data views.

## Result metadata and failures

The successful application payload has exactly these root keys:
`schemaVersion`, `requestId`, `slideId`, `status: "succeeded"`,
`document: {mediaType: "text/html", html}`, and `metadata`.

Metadata includes generator/schema/catalog/prompt/runtime versions, deployment,
nullable reported model/request ID/token counts, timestamps/duration, selected
layout/component IDs, supported/emitted interactions, warnings and named
validation statuses. Input, selection and packaging are `"passed"` on success.
Browser is always `"not-run"` for normal generation; passing the package tests
does not label individual requests browser-validated.

SHA-256 covers canonical validated-plan UTF-8 and final HTML UTF-8.
Canonical JSON sorts object keys lexically and preserves array order.
Resource digests cover embedded script, CSS, chart JSON and actual referenced
image bytes. Metadata is outside the HTML, avoiding self-referential hashes.
Digests identify bytes; they do not authenticate them.

Failures have a JSON-RPC `error`, never empty successful HTML or a failed task
containing request history. Invalid input/capacity uses `-32602`; `busy` uses
`-32004`; generation failures use `-32006`.
Safe metadata includes the fixed category and server-generated correlation ID:
`invalid-plan`, `configuration`, `provider-unavailable`,
`provider-output-invalid`, `deadline`, `render-failed`, `output-too-large`,
or `busy`. Body-parser failures have fixed messages, with HTTP 400 for malformed
JSON and 413 for oversized bodies. Unsupported operations return protocol
errors rather than claiming capability.

When Azure returns an HTTP error, the server log includes the numeric
`http.response.status_code`, but never the upstream message, headers, endpoint
or key. Common checks: 400 for API/model/schema incompatibility; 401/403 for
credentials/access; 404 for endpoint/deployment; 429 for quota/rate limits.
The public error envelope remains the fixed category and correlation ID.

## Frameworks, interactions and offline boundary

React/ReactDOM render semantic static markup on the server, without hydration.
Modular ECharts uses SVG charts; Dagre lays out trusted SVG flows on the server.
esbuild produces a single embedded classic-script IIFE.
Sharp validates raster pixels; Zod owns the strict contracts.
OpenTelemetry API hooks have no default exporter or telemetry network requests.

Native controls support component/row selection and details, chart point/series
inspection, legend toggles, diagram node/edge inspection, image enlargement and
reset. Chart pointer selections synchronize native controls. Dialogs support
Escape, close and focus return. Selection has non-color cues; themes use system
fonts, visible focus and reduced-motion behavior.

Bar/line series use field IDs for independent selection and visibility, not
display labels. Equal labels remain unchanged on legend buttons; their
accessible names and series-selector options include field IDs to distinguish
them. Generated detail targets use separate, unambiguous namespaces so valid
caller IDs cannot redirect a row or component disclosure.

The document contains referenced facts, data and image bytes in readable form.
Treat it as data disclosure, not encryption. There are no downloads, editing,
saving controls, filtering, cross-drilldown or external navigation.
Hash-authorized CSP blocks remote resources/connects, forms, objects and frames;
no `unsafe-inline` or `unsafe-eval` is permitted.
If you build a host preview, use a script-enabled sandbox without
`allow-same-origin` and keep CSP intact.

The service is unauthenticated and local-development only. Do not expose it
publicly without separate authentication, isolation and hosting controls.
Pointing the existing router at it does not translate a request into this
contract; the unchanged router still requires routing text and configured
creator/editor destinations.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for redistribution.

## Verification and programmatic use

```powershell
npm.cmd --prefix src\html-slide-writer test
npm.cmd --prefix src\html-slide-writer run test:browser
```

Node tests use injected providers and SDK fetch responses, never paid Azure
calls. Browser tests use installed Microsoft Edge through Playwright, copying
only the HTML outside the source tree with networking disabled. No automatic
browser download is required when Edge is installed.
They cover all six example families, both themes, three layouts,
keyboard/pointer state, dialogs/focus, dense scatter, inert delimiters,
computed chart names, independent equal-label series visibility, collision-free
details, reduced motion and measured text/control contrast.
They do not establish full WCAG certification, real screen-reader behavior,
multiple-engine compatibility or deployment-specific Azure capabilities.
Live Azure smoke testing requires explicit opt-in.

[index.ts](index.ts) exports schemas/types, `createApp`, `createGenerator`,
`createAzureProvider` and `renderSlide`. `createApp` does not listen;
the caller owns the server and optional shutdown signal.
`createGenerator({renderer: renderSlide, provider})` accepts a typed injectable
selection provider. `createAzureProvider(env, {fetch})` permits offline SDK
transport tests. Build before using the exported renderer so its package-owned
runtime assets exist. No sibling package is a runtime dependency.
