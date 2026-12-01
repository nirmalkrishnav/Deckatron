<!-- markdownlint-disable-file -->
# Task Research: TypeScript HTML slide writer A2A application

| Field | Value |
|---|---|
| Date | 2026-11-25 |
| Researcher / agent | rpi-research |
| Output mode | convergence |

## Executive Summary

The application is feasible as an independent TypeScript A2A package under src. The user confirmed a hybrid generator: Azure OpenAI selects constrained components; trusted code produces one standalone interactive HTML slide per request.

Recommend schema-validated component references, a selectively bundled ECharts SVG runtime for charts, Dagre-assisted process-graph layout, and native HTML/SVG controls for the other components. Embed the browser code, styles and approved image bytes in the returned HTML. Keep the planner's facts and data authoritative; the model must not author arbitrary code or invent values.

Research completed two full Wider, Deeper and Contrarian cycles. All material scope questions are resolved and planning can start. Confidence is high in the source/API findings, but the proposed application has not been built: actual planner compatibility, live Azure capability, bundle size, latency and browser interaction quality remain implementation acceptance checks. No application source changed, no services started, and no credentials were read.

## What You May Not Know

* Dataset metadata alone cannot produce a factual chart. Chart plans need actual values supplied by the caller, or an explicit unsupported/missing-data error.
* The router accepts structured parts, but a new routing request also requires text. The planner can call this writer directly over A2A without changing routing behavior.
* AzureOpenAI does not infer this repository's AZURE_OPENAI_API_VERSION variable: it must be passed explicitly as apiVersion. Seconds-based AZURE_OPENAI_TIMEOUT must be converted to milliseconds.
* A single slide does not need reveal.js or deck navigation. The confirmed interactive chart catalog does justify a reusable chart runtime instead of a bespoke static chart renderer.
* ECharts chart descriptions do not supply a keyboard interaction model. Native controls must provide equivalent selection, legend and detail actions.
* A single-file result can contain every dataset value needed by its tooltips and detail views. Treat that HTML as data disclosure to its recipients; unused or private source data should not be embedded.

## Findings

### F4: A separate TypeScript A2A package fits the repository, but the builder is not a planner

The current builder is an immediate acknowledgement service, not a generator or planner. Its ESM, strict NodeNext TypeScript, Express, and official A2A SDK composition provide a local pattern for a sibling application. No slide-plan schema appears in the tracked source inventory. The writer must therefore expose a new explicit contract rather than claim compatibility with an existing planner.

* Questions: Q4, Q5
* Evidence state: evidence-backed finding
* Evidence: C4-C8; W13
* Confidence and limits: High for current inspected source and tracked inventory. The public SDK and current application agree; planner behavior is not available to verify.

### F5: Standalone HTML packaging does not make model-authored JavaScript trusted

The selected slide guidance distinguishes embedding assets from sanitizing executable code. A generated file can contain all CSS/JS and still perform network requests when opened. Generation strategy and the preview execution boundary need explicit treatment.

* Questions: Q6, Q7
* Evidence state: evidence-backed finding
* Evidence: W14, W18, W20, W25; selected hve-slides bundling/security guidance
* Confidence and limits: High for the packaging/trust distinction. Schema-constrained model output validates shape, not rendering quality or code behavior. With D4 confirmed, arbitrary generated HTML/CSS/JS is outside the chosen model boundary.

### F6: Azure settings can be reused without importing Python, but explicit mapping matters

The existing settings and official TypeScript SDK support a server-side Azure client. Preserve AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY, AZURE_OPENAI_DEPLOYMENT, AZURE_OPENAI_API_VERSION and AZURE_OPENAI_TIMEOUT; pass them explicitly instead of relying on SDK defaults. Keep the dated Chat Completions API for compatibility rather than silently switching the shared configuration to Azure's newer v1/Responses shape.

* Questions: Q4, Q6
* Evidence state: evidence-backed finding
* Evidence: C9, C12; W15, W16, W22-W24, W26
* Confidence and limits: High for API signatures and configuration mapping; no live deployment was contacted, so actual deployment/schema support remains an implementation acceptance check.

Use the configured deployment as the model parameter, and parse a named object schema through `chat.completions.parse` with `zodResponseFormat`. Model-facing schemas must use supported JSON Schema features, with nullable required fields instead of optional properties where required by structured outputs. Run semantic validation separately, especially for reference resolution and dataset consistency.

SDK default retries and long timeouts can exceed an outer request budget. Set a deliberate bounded generation deadline and retry policy; do not silently retry model/schema failures into a different rendering strategy. Allow card discovery/health before Azure configuration, while generation reports a safe explicit configuration error.

### F7: A referenced render specification protects facts better than model-written content

The brief identifies storyline, content, layout, data metadata and visualization types, but no producer schema exists in this repository. A proposed versioned contract should separate authoritative content and data from presentational choices. The model selects component IDs, allowed layout slots, content IDs, dataset IDs, field bindings and theme tokens, not raw code or replacement values.

* Questions: Q5, Q6
* Evidence state: partially supported claim
* Evidence: C6, C11; W14, W16, W19, W24
* Confidence and limits: Strong architectural rationale and applicable schema APIs, but this is a proposed contract, not verified compatibility with an existing planner. An agreed fixture from the future planner is still required.

Illustrative contract boundaries, not implemented types:

| Boundary | Required information | Invariant |
|---|---|---|
| SlidePlan v1 | schemaVersion, requestId, slideId, storyline (purpose/key message), content blocks with IDs, layout plan, datasets with IDs, planned visualizations, theme/canvas constraints | Exactly one slide; no arbitrary code or filesystem/network instructions |
| Content blocks | Stable ID, kind, supplied text/items/value and source references | Final required content resolves from caller input; model cannot invent figures or silently drop blocks |
| Dataset | Stable ID, field definitions/types/units, actual rows/values, source metadata | Metadata is not a substitute for values; reject missing chart data, non-finite numeric values, duplicate IDs and invalid field bindings |
| Visualization plan | Stable ID, supported type, dataset ID, field bindings, title/description and formatting intent | Preserve requested chart semantics; unsupported types fail explicitly, not silent substitution |
| Model RenderSpec v1 | layout ID, component selections and slot assignments, content/visualization references, approved theme tokens | Strict enums, no HTML/CSS/JS strings, arbitrary URLs, expressions or invented data; all references and required coverage verified after parse |
| SlideResult v1 | schemaVersion, requestId, slideId, successful generation status, document (mediaType text/html and complete HTML string), generation metadata | Only return successful HTML after required checks pass; all CSS/JS/resources needed to display the slide are embedded |

Generation metadata should be factual: generator/schema/component-catalog/prompt versions, configured deployment and reported model when available, provider request ID when available, actual token usage or null (never guessed), timestamps/duration, plan and output digests, selected component/layout IDs, structured warnings, and validation results with passed/failed/not-run states. Hashes identify bytes, not signatures. Do not return credentials, system prompts, full model transcripts or unused source datasets in metadata.

The input remains authoritative for storyline and provided content. If editing or summarizing content is later desired, that is a distinct user-owned expansion, not implied by selecting components. Data aggregation/formatting must use trusted, declared operations and record changes; do not let an LLM recalculate figures.

### F8: A bounded Message result is viable; task state is needed only if the service promises jobs

The current builder publishes one immediate Message, and the router can relay either Message or Task. The SDK supports blocking sends and returnImmediately task workflows. For one bounded model call and one slide, a synchronous Message with one versioned JSON result is the smallest viable contract. This is a proposal, not a latency measurement.

* Questions: Q4, Q5, Q7
* Evidence state: partially supported claim
* Evidence: C6-C8, C13; W13, W17, W21, W27
* Confidence and limits: High for protocol capability; feasibility within the eventual generation deadline needs a timed fixture. No latency or load test ran.

The service should accept exactly one validated slide-plan data part in a ROLE_USER message, preserve the A2A context ID, and return a ROLE_AGENT Message containing the JSON result. Reject malformed, missing, ambiguous or unsupported plans before expensive calls. A data-only direct request is sufficient; a new request through the router also requires its routing text.

Do not advertise task cancellation, streaming, push notifications, persisted jobs or nonblocking polling unless actually implemented. For a synchronous-only contract, explicitly reject returnImmediately requests rather than imply an immediate job handle. If latency requirements later require jobs, use real task states and artifacts with polling/cancellation; do not leave a Promise running behind an acknowledged success.

The SDK can turn executor errors into failed tasks containing incoming history and error text. Validate before executor invocation and map known generation failures to safe, explicit errors at the boundary, with category/request-ID logging only. Never let raw provider exceptions or the root .env enter wire responses or logs.

### F9: The initial static chart direction no longer covers the confirmed interactive catalog

A small trusted HTML/SVG renderer was viable before D6-D7. The user then required text/bullets, KPIs, tables, bar/line/pie-donut/scatter charts, process/flow diagrams and images, with presentation-level interactions. Static chart images alone do not satisfy that expanded requirement. Retain the single-slide/no-deck-framework boundary, but use the interactive runtime recommendation in F10.

* Questions: Q6, Q7
* Evidence state: weakened/disproved claim
* Evidence: D6-D7; C11; W18-W20, W25, W28-W30; selected hve-slides validation/bundling guidance
* Confidence and limits: High that static-only output would miss the confirmed interaction scope. The original small-catalog recommendation is superseded, not an alternative implementation of the confirmed brief.

Containment means a complete HTML document with embedded CSS, inline SVG/approved assets, system fonts or embedded licensed fonts, and trusted embedded JavaScript for the confirmed interactions. No CDN, external CSS import, remote dataset fetch or relative runtime asset path should be needed.

Escaping must follow each HTML/SVG/attribute/raw-text context; treat planner strings as text and do not accept arbitrary SVG markup or CSS properties. Restrict resource URLs and serialize embedded data safely. Use a restrictive policy permitting only packaged content, with hashes for trusted inline code/styles where needed and explicit network restrictions. Meta CSP has limits and does not replace host-side isolation or sanitization.

Verification needs the actual generated file opened independently of the source tree, with network disabled and requests monitored, no console/page errors, correct plotted values/labels/units, no clipping/overflow at the declared canvas, long-label and dense-data fixtures, semantic reading order and text alternatives, contrast and keyboard checks for any interaction. Static/schema tests cannot establish those properties.

### F10: ECharts plus a small native interaction layer covers the expanded requirements

ECharts documents modular chart imports, SVG rendering, pointer events and programmatic highlight/tooltip/legend actions. Those APIs cover the requested bar, line, pie/donut and scatter families without writing separate chart engines. Dagre calculates directed node/edge positions; trusted SVG and native controls can render and inspect flow diagrams. Text, lists, KPIs, tables and image inspection remain native HTML responsibilities.

* Questions: Q5-Q7
* Evidence state: evidence-backed finding
* Evidence: W29-W32, W34-W40, W43; D6-D7
* Confidence and limits: High for documented and tagged APIs. The combination is an evidence-supported recommendation, not an executed prototype or measured fastest/smallest choice. Lockfile resolution, build and browser compatibility remain unverified.

The public model schema should remain application-owned, not expose arbitrary ECharts options or Dagre options. Trusted adapters construct a narrow ComposeOption type from the validated content/data references and approved presentation tokens. Use only necessary chart/component modules and SVGRenderer in a build-time browser bundle. An esbuild-style self-contained classic-script/IIFE bundle avoids runtime imports and separate chunks. Dagre can run during generation so its layout engine need not be shipped in every slide.

The recommended initial contract includes diagram nodes/edges and image asset references in addition to the F7 fields. Validate unique graph IDs, existing edge endpoints, bounded node dimensions/labels and finite returned geometry. Image assets should arrive as caller-supplied embedded raster bytes with MIME/type/decoded-byte/dimension checks, alt text and optional provenance; remote URLs, arbitrary local paths and caller-supplied active SVG are unsupported in the initial profile. Preserve image aspect ratio and use an explicit fit/crop token, never hidden content mutation. Reject missing assets rather than fetch them implicitly.

| Component | Presentation interaction contract | Keyboard-equivalent behavior and factual source |
|---|---|---|
| Text and bullets | Select/emphasize a block and reveal its provided details/source | Native button/disclosure; Enter/Space; body and detail text resolve to planner content IDs |
| KPI cards | Highlight and reveal value definition, units and source | Native detail control; no model-calculated KPI values |
| Tables | Select/highlight a row and inspect provided details | Native row/detail buttons and semantic table headers; sorting/filtering not included |
| Bar and line charts | Point/series highlight, values in tooltips/details, legend visibility toggle | Native item/series controls dispatch the same chart actions; accessible data table; axis/units from dataset metadata |
| Pie/donut charts | Segment highlight/select, values and legend toggles | Native category controls plus detail view; reject invalid negative/non-finite part-to-whole data; define zero-total state explicitly |
| Scatter plots | Point highlight/select and x/y/details | Native point selector and data table; keep stable IDs for coincident points, never silently aggregate |
| Process/flow diagrams | Node/edge selection with local description inspection | Native node/edge controls and text relationship list; rendered connections resolve to input graph |
| Images | Open enlarged local inspection view and caption/source details | Native button/dialog with Escape, reachable close, focus return and supplied alt text |

These are recommended concrete meanings of the user-confirmed interaction depth, not permission for new generated claims, external navigation, editing, filtering or cross-component drill-down. Detail fields may be absent only when the schema permits it; then show the supported factual detail, not invented prose. Preserve a deterministic local reset for selections/toggles and reduced-motion behavior.

### F11: Chart options, hover behavior and CSP need explicit boundaries

ECharts' own guidance warns that some option fields accept raw HTML, CSS, URLs or function callbacks. The renderer must construct a restricted option object itself, not forward planner/model objects. A generated JSON object is not automatically safe merely because it contains no JavaScript function values.

* Questions: Q6, Q7
* Evidence state: evidence-backed finding
* Evidence: W18, W25, W31, W37, W39, W41-W45; selected accessibility method-adequacy guidance
* Confidence and limits: High for documented risk/API behavior. No CSP policy, keyboard path or image decoder has been exercised against generated project output.

Use explicit SVG-compatible richText tooltips or a trusted native text detail surface instead of arbitrary HTML formatter output. Disallow model-controlled formatter callbacks, extraCssText, title links, image URLs, transforms/regex, custom series functions and download/external-navigation features. Keep chart inputs as sanitized display text and validated numeric/category values.

The tagged ECharts 6.1.0 source uses aria.enabled and aria.label.description, while parts of its handbook still show aria.show. Prefer the pinned implementation and require a browser assertion of the computed description. The source sets a chart role and description; it does not establish keyboard selection. Equivalent native controls and actual interaction tests remain required.

Do not treat default hover tooltips as automatically accessible: the tagged defaults include enterable false. Any hover/focus popup must support dismissible, hoverable and persistent behavior where applicable; Escape and a persistent detail surface should have defined semantics and tests. The chart and native controls must reflect the same selected/visible-series state.

CSP must be tested with the pinned runtime rather than assumed. Hash trusted inline scripts/styles, block network connections and external resources, and do not enable unsafe-eval. style-src-attr can block setAttribute/style.cssText but not direct DOM style-property updates. Some chart/library styling paths may require compatibility adjustments; record them explicitly rather than silently weaken the policy. A sandboxed preview should omit allow-same-origin when scripts are enabled; sandboxing alone does not block requests. Browser tests must monitor attempted requests with network disabled.

Generation metadata should list supported and emitted interactions, embedded runtime/component versions and resource digests, and separate validation performed during generation from later browser validation. Not-run browser checks must remain not-run, never success-shaped defaults.

## Recommendation and Alternatives

* Recommendation: Keep the user-selected hybrid in an independent proposed src/html-slide-writer package. Azure returns a strict RenderSpec referencing planner content/data; trusted TypeScript produces complete HTML with an embedded ECharts SVG interaction runtime, Dagre-laid-out process SVG, native component controls and factual metadata.
* Rationale: C4-C14 and W13-W45 support the transport, provider, configuration, interaction and packaging boundaries. Do not replace the existing placeholder, introduce a Python dependency, execute model-written code or add deck assembly.
* What could change the result: A production timing requirement, very large datasets, a different image source policy or a browser/CSP compatibility failure may justify task-backed execution, another renderer or narrower advertised capacities. An actual planner fixture may revise the proposed schema.

| Option | Benefits | Costs and risks | Evidence | Disposition |
|---|---|---|---|---|
| Hybrid RenderSpec, modular ECharts SVG, Dagre geometry and native controls | Covers confirmed interactive families; typed chart adapters, portable embedded runtime; graph engine stays server-side | Runtime bytes per slide, keyboard adapters, CSP and output validation work | C5-C14, W14-W18, W24-W45 | Recommended; user selected hybrid/catalog/interaction scope |
| Small custom static HTML/SVG renderer | Few runtime dependencies | Does not satisfy full confirmed interactive catalog without substantial custom chart work | D6-D7, F9 | Rejected as initial direction under expanded scope |
| Hybrid Vega-Lite/Vega browser runtime | Declarative charts and rich interaction primitives | Needs strict loader/expression/interpreter boundaries and separate native component/graph behavior | W19, W20, W28 | Viable alternative, not selected; no measured superiority claimed |
| Hybrid Plotly runtime | Documented interactive chart library | Still needs constrained options, native components/graph handling and offline/keyboard evidence | W33, W37 | Viable alternative; no requirement warrants it over the modular ECharts fit |
| Server-only chart SVG snapshots | Portable static charts without browser chart runtime | Static snapshots alone miss live tooltip/highlight/legend interactions | W28, D7 | Rejected as complete delivery; optional future preview/export |
| Deterministic templates only | Repeatable, no inference latency | Omits user-selected model component selection | C6, D4 | Rejected by user choice |
| LLM-authored arbitrary HTML/CSS/JS | Flexible layouts | Larger execution and fidelity boundary; harder validation | W14, W18, W25 | Rejected by user choice |
| reveal.js/full deck runtime | Navigation and deck features | Unneeded for one slide; expands dependency and output scope | D5, selected hve-slides guidance | Deferred outside confirmed scope |

## Scope and Questions

* Goal: Research a new self-contained TypeScript A2A slide writer under src, accepting a planner's slide-plan object and returning contained HTML/CSS/JavaScript with generation metadata.
* Audience and use: Repository maintainer and subsequent implementation planning.
* In scope: Existing router and builder patterns, planner data contracts, model/provider conventions, Node/npm tooling, A2A request/result lifecycle, standalone slide output, visualization choices, runtime validation and verification requirements.
* Out of scope: Implementing the application, modifying source or dependency manifests, starting services, publishing, building an entire deck editor, or changing the planner/router without explicit direction.
* Criteria: Preserve existing services; define explicit request/result contracts; maintain planner fidelity, data provenance, safe execution boundaries, portable slide output, and testable failures.
* Requested output: Evidence-backed direction and alternatives preparing planning, not implementation.

| ID | Question | Source | Status |
|---|---|---|---|
| Q4 | What existing service, A2A, and toolchain conventions should the new application follow? | User goal and repository compatibility | Answered: F4, F6, F8 |
| Q5 | What input/output contract preserves storyline, content, layout, data metadata, and visualization intent? | User-specified input/output | Answered at research-design level in F7, F10, F11; concrete future-planner fixture belongs in planning |
| Q6 | Should rendering be model-authored, template-based, or hybrid, and which runtime/provider fits? | Material intake uncertainty | Answered by D4-D7 and F6, F9-F11 |
| Q7 | What makes the output genuinely self-contained, safe to preview, and verifiable? | Delivery requirements and adjacent risks | Answered as acceptance criteria in F5, F8-F11; execution deferred |

## Decisions and Feedback

| Group | Decision or feedback item | Status | Owner | Rationale or input needed | Evidence | Impact of answer |
|---|---|---|---|---|---|---|
| D3 | Research only; TypeScript self-contained application under src | Confirmed | User | Explicit invocation and arguments | User brief | Source writes prohibited in this phase |
| D4 | Hybrid model-selected constrained components using existing Azure OpenAI settings in root .env | Confirmed | User | User answered the focused strategy question | User answer; C6, C9, W14 | Research schema-constrained component selection and trusted rendering, not arbitrary generated code |
| D5 | One slide plan produces one standalone HTML slide | Confirmed | User | User selected one slide per request | User answer; C4, C6 | Excludes batch generation and deck navigation/assembly |
| D6 | All offered components required: text/bullets, KPIs, tables, bar/line/pie-donut/scatter charts, process/flow diagrams, and images | Confirmed | User | User selected all options and added "All options are interactable" | User answer; F7, F9 | Small static catalog no longer sufficient; re-enter research for chart/runtime and interaction contracts |
| D7 | Presentation interactions only: tooltips, highlight/select, legend toggles, keyboard detail reveals and diagram/image inspection | Confirmed | User | User selected presentation interaction depth | User answer | Exclude data-exploration filters/cross-filtering, authoring, editing and saving |

All material research decisions are resolved. No further decision walkthrough is required. The user answers are preserved in the participation log. F10's interaction matrix and library selection are evidence-supported recommendations for planning, not claims that an implementation already exists.

Title, source/caption text, theme tokens and layout slots are shared primitives. The component catalog means all selected component types are supported by the application, not that every generated slide must contain every type. A slide must implement the selected interactions appropriate to its emitted components; decorative headings should not become meaningless focus stops.

## Risks and Open Questions

| Priority | Type | Risk, question, or research item | Impact | Smallest action or evidence needed | Owner |
|---|---|---|---|---|---|
| High | Risk | No actual upstream SlidePlan producer/schema or sample | Proposed contract may differ from future planner | Agree a versioned planner/writer fixture in planning, before implementation integration | Downstream |
| High | Risk | A dataset may contain metadata but no actual values | A rendered chart would invent facts | Require actual chart data and reject missing data explicitly | Downstream |
| High | Risk | Live Azure deployment capability is unknown without a permitted test | Authentication/schema incompatibility may block generation | Implementation-time opt-in smoke test using configured deployment; never persist secrets | Downstream |
| High | Risk | SDK failure conversion can disclose input history/provider text | Unsafe responses/logs | Validate early and test safe error mapping with sentinel data | Downstream |
| Medium | Risk | Latency/deadline and input/output capacities not measured | Timeouts or excessive memory/cost | Set explicit limits and complete boundary tests in implementation; test outer/inner timeout interaction | Downstream |
| Medium | Risk | Oversized content can overflow a fixed slide | Unreadable slide despite valid JSON | Bounded catalogs plus browser overflow/long-content fixtures; explicit failure rather than truncation | Downstream |
| Medium | Risk | ECharts aria alone does not provide equivalent keyboard selection/legend actions | Pointer-only interactive output | Native controls, shared state and actual keyboard-driven tests for every emitted component family | Downstream |
| Medium | Risk | Chart runtime or image data may exceed acceptable single-slide payload size | Slow loading or large A2A payloads | Measure browser bundle and embedded image/dataset bytes; declare and test rejection thresholds | Downstream |
| Medium | Risk | CSP/runtime style compatibility remains untested | Blank or partly interactive charts | Test the pinned runtime and exact final policy in isolated generated HTML | Downstream |
| Medium | Further research | Need remote assets, very large datasets, exploration or asynchronous jobs | Changes model/render/transport boundaries | Re-enter research only if later constraints exceed the recommended embedded/presentation profile or synchronous budget | User/downstream |
| Medium | Risk | Loopback without authentication is only a local development posture | Unsafe shared-network deployment | Preserve loopback default; require an explicit deployment/auth decision before external exposure | Downstream |

## Planning Readiness and Next Step

| Field | Record |
|---|---|
| Research disposition | executed; complete |
| Decision participation | user-owned; standalone explicit research invocation |
| Planning Readiness | Ready; F4-F11, C4-C14 and W13-W45 establish a bounded planning basis; implementation proof is explicitly not claimed |
| Research depth and helpers | Cycles 2 and 3 each completed Wider, Deeper, Contrarian and synthesis; no helpers |
| Blockers | None for planning; live Azure, concrete planner fixture and browser/size/timing validation remain implementation prerequisites |
| Output mode and planning support | convergence; supports planning |
| Continuation owner | user |
| Required gates or confirmations | D3-D7 confirmed; no unresolved material user-owned choice |
| Next action | Advise /rpi-plan; do not invoke a peer phase |
| Primary evidence file | .copilot-tracking/research/2026-11-25/html-slide-writer-research.md; date from user-supplied current_datetime |

## Research Record

### Method and Boundaries

| Field | Record |
|---|---|
| Research posture and provenance | balanced; skill default |
| Helper lane effort | auto; no helpers warranted for the initial continuous repository trace |
| Completion basis | Q4-Q7 answered at research-design level; complete cycles under original and revised scope; all material user choices resolved; further generic sources would be redundant. Missing execution evidence belongs to implementation, not another speculative search. |
| Explicit limits or deadline | Research-only writes; PowerShell for Node/npm; caller-provided Node executable |
| Codebase and external scope | C:\dev\Deckatron, excluding .env and unrelated files; official A2A, runtime, browser and generation-library documentation as needed |
| Initial candidate areas | src, README.md, pyproject.toml, existing research and current service manifests; A2A SDK, structured model output, HTML packaging and visualization references |
| Evidence root | C:\dev\Deckatron\.copilot-tracking\research |
| Resolved artifact path | C:\dev\Deckatron\.copilot-tracking\research\2026-11-25\html-slide-writer-research.md |
| Constraints and excluded sources | No source/dependency edits, installations or service starts; do not read secrets or send private code externally; paraphrase sources |
| Prior knowledge | Earlier .copilot-tracking/research/2026-11-20/deck-builder-a2a-placeholder-research.md is discovery context, not current proof. Its services paths may be stale. Continue Q1-Q3, C1-C3, W1-W12, D1-D2 and three earlier findings with Q4, C4, W13, D3 and F4 onward. Cycle numbering continues at 2. |
| Toolchain direction | Use PowerShell; Node executable C:\Users\nikrishna\AppData\Local\fnm_multishells\17720_1795610232625\node.exe; verify rather than assuming runtime |
| Installed reference provenance | hve-slides references/bundling.md and SECURITY.md read from the loaded plugin root as scoped design guidance only, not project implementation or code copied into the repository |
| Additional reference provenance | hve-slides references/validation.md and accessibility SKILL.md method-adequacy guidance read from their loaded plugin roots; used only for acceptance-method boundaries, not as evidence of this application's conformance |
| Nonfunctional decisions intentionally left to planning | Exact supported canvas/layout/theme token vocabulary, capacities, synchronous deadline and retry limits require declared constants and boundary tests, not speculative research measurements. Model/SDK versions are candidate baselines, not installed or lockfile-verified dependencies. |

### Extensions and Participation

#### Extension Registry

| Kind | Candidate | Provenance and scoped contract | Selected or skipped reason |
|---|---|---|---|
| Instruction | copilot-tracking and copilot-tracking-location | Research evidence path | Selected: repository-root research artifact and stable evidence ownership |
| Instruction | markdown and writing-style | Markdown artifact | Selected; tracking disable marker exempts general Markdown schema rules |
| Instruction | licensing-posture | Tracking content | Selected: paraphrase-first public sources |
| Skill | hve-slides | Available description includes slide research and standalone HTML | Selected as scoped reference guidance only; no authoring/rendering workflow or writes |
| Skill | accessibility | Interactive slide acceptance criteria and method adequacy | Selected during Cycle 3: keyboard operation cannot be inferred from chart aria descriptions; scoped reference only, no assessment workflow or harness execution |
| Skill | owasp-agentic and owasp-llm | Adjacent model output risks | Skipped: no security assessment requested; document relevant boundaries without expanding into audit |
| Skill | rpi-plan, rpi-implement, rpi-review | Peer phases | Skipped: research-only boundary |
| Instruction | Source-language authoring instructions | Potential TypeScript/Python inputs | Read-only inputs; no source authoring in scope, reconsider only if write scope changes |
| Instruction | telemetry-overlay | Listed patterns do not include research root | Skipped: does not match artifact path |

#### Direction and Participation Log

| Checkpoint or change | Question, direction, or rationale | Answer or no-interaction reason | Result and revalidation effect |
|---|---|---|---|
| Intake | Research feasibility and contracts for stated application | Brief sufficient to inspect existing patterns before material design question | Keep balanced posture and user-owned decisions |
| Prior knowledge gate | Prior research located by direct ignored-folder listing; history checked | Earlier research is context only; no current claims adopted | Reverify current source and published contracts |
| D4 generation strategy | Model-authored code, deterministic templates, or hybrid; provider | User: "Hybrid: LLM selects constrained components"; "Use existing Azure OpenAI configuration in .env file" | Select constrained component specification and TypeScript Azure client research; do not read .env values |
| D5 generation unit | One slide, separate batch outputs, or full deck | User: "One slide plan → one standalone HTML slide" | Restrict contract to a single plan/result and exclude deck runtime dependencies |
| D6 catalog | Select first-version components | User selected every offered component and added "All options are interactable" | Expand chart/diagram/image research; prior small static catalog is no longer sufficient; clarify interaction depth |
| D7 interaction depth | Presentation, exploration or editing | User selected presentation tooltips/highlights/legend toggles, keyboard detail reveals and diagram/image inspection | Keep one-slide portable runtime; exclude filters/cross-filtering and saving edits |
| Final synthesis | Confirm whether another material scope choice remains | None; do not request acknowledgment merely to close research | Ready for standalone planning advice; no automatic continuation |

### Research Cycle Log

#### Cycle 2

* Active posture, controls, and limits: balanced, research-only, PowerShell for Node/npm, no secrets or external sharing of source.

##### Wave 1: Wider

* Focus and questions: Current package boundaries, provider conventions, prior planner contracts, A2A SDK surface, and standalone slide guidance.
* Evidence: C4-C11 establish a Python router, independent TypeScript acknowledgement package, existing Python Azure client, strict NodeNext build, and caller-supplied Node v26.13.1. W13 confirms native A2A 1.0 SDK architecture; W14 distinguishes structured output from unrestricted JSON.
* Reflection: Current source paths replace stale services paths in prior research and semantic search results. The writer can reuse patterns, not builder business logic or a nonexistent slide schema. Prioritize a user-owned generation-strategy choice before selecting model and renderer contracts. No helpers ran.

##### Wave 2: Deeper

* Focus and questions: Hybrid component vocabulary and validation, Azure TypeScript client/configuration, A2A data and artifact schemas, result metadata, one-slide versus deck boundary.
* Active user control: D4 selects hybrid and existing root .env Azure settings.
* Evidence: C12 establishes exact Azure environment key names, a seconds-based timeout, and discovery-before-configuration behavior. C13 demonstrates raw A2A 1.0 wire assertions and dependency-injected listener patterns. W15-W19 establish the TypeScript Azure client and parsed Zod schema helpers, A2A task events, isolated iframe restrictions, and declarative visualization compilation. Read-only npm metadata reports openai 7.59.0 (Node >=22) and zod 4.6.7, compatible peer ranges; no packages installed.
* Reflection: A new TypeScript Azure client can preserve the existing configuration contract without a Python dependency. A model-facing specification must contain references to authoritative content/data rather than replacement facts. Shape validation is necessary but insufficient: cross-reference, permitted component, numeric finiteness, and actual browser checks remain essential. Decide output granularity before defining the public response. Old guessed upstream azure.md/helpers.md paths returned 404; use the current README-linked docs and actual helper source instead.

##### Wave 3: Contrarian

* Focus and questions: Challenge whether schema validation guarantees factual fidelity; whether metadata-only datasets can render charts; whether a deck framework or general chart engine is necessary for one slide; whether immediate Message or asynchronous Task is the simpler honest lifecycle; whether local bundling proves portability/safety.
* Evidence: W20 directly challenges a default Vega browser-runtime choice because of dynamic expression evaluation and network-dependent examples; W28 preserves server-side SVG as a viable alternative. W23 distinguishes Azure's current v1 API from the dated client required to preserve C12. W24 confirms schema subset restrictions and continued Chat Completions parsing support. W26 proves the AZURE_OPENAI_API_VERSION/OPENAI_API_VERSION name mismatch and timeout units. W27 shows both Message/task choices and error-task history, challenging unmodified placeholder executor error handling. C8 shows data-only router requests need routing text; C14 confirms origin-restricted downstream discovery.
* Reflection: Retain the hybrid but narrow the model to references, not authored facts/code. Do not introduce a full-deck framework for a one-slide contract. Do not claim valid JSON proves data fidelity, offline behavior or visual quality. An immediate bounded Message is viable but not yet latency-proven; asynchronous Task remains a conditional alternative. No helpers ran.

##### Synthesis and Re-entry

| Material or claim | Evidence | Disposition | Rationale | User-facing effect |
|---|---|---|---|---|
| Independent strict TypeScript A2A sibling | C4-C8, W13 | Accepted | Matches current package boundaries and transport | F4, F8 |
| Hybrid using existing Azure configuration | C9, C12, W14-W16, W23, W24, W26; D4 | Accepted | User-confirmed and supported by official SDK | F6, F7 |
| One plan to one standalone HTML slide | D5 | Accepted | User-confirmed output granularity | Excludes deck assembly |
| Model-generated facts/raw code | W14, W18, W24, W25 | Rejected | Contradicts hybrid constraints and weakens fidelity/trust boundary | F5, F7 |
| Schema/bundle success proves browser quality | W18, W20, W25 | Rejected | Neither validates runtime resources, fidelity or clipping | F9 |
| Metadata-only charts | Q5, F7 | Rejected | Values are required to make factual marks; no data fetching authorized | Missing-data failure |
| General chart engine or real background jobs | W17, W19, W20, W27, W28 | Deferred | Valuable only with broader visuals or timing needs | D6 and explicit further-research triggers |

* Another complete three-wave cycle needed: Yes; D6 requires the broader catalog and adds interaction.
* Trigger or stop basis: User-owned decision materially expands the renderer/runtime and quality questions; validate alternatives under the changed brief.
* Readiness or revalidation effect: Not ready pending D7 and complete Cycle 3; small-catalog recommendation superseded.

#### Cycle 3

* Active posture, controls, and limits: balanced; D3-D7 retained. All nine component categories; presentation-level interactions only. No arbitrary model code, data exploration, editing, service starts or source changes.

##### Wave 1: Wider

* Focus and questions: Broader chart engines, directed graph layout, presentation interactions, and method-adequate accessibility evidence.
* Evidence: W29 documents modular ECharts imports and strict ComposeOption types; W30 documents events and programmatic highlight/tooltip actions; W31 documents aria descriptions/decal patterns, not a complete keyboard interface. W32 identifies Dagre as rendering-agnostic directed graph layout. W33 confirms Plotly as another interactive runtime alternative.
* Reflection: Prioritize a selectively bundled ECharts runtime for the four requested chart families (pie/donut share one family), native HTML for text/KPI/table/image interactions, and Dagre-derived trusted SVG for process graphs. Broad capability is supported, not yet portable-runtime execution proof. Investigate keyboard equivalents, CSP/style behavior and exact versions before recommending this combination. No helpers ran.

##### Wave 2: Deeper

* Focus and questions: Modular chart typing, SVG mode and tooltip behavior, native detail dialogs, directed layout, package versions and keyboard parity.
* Evidence: W29-W31 and W34-W40 establish selective chart registration, SVG init, dispatchAction, native modal dialogs, keyboard equivalence, npm package versions, tagged tooltip richText support and Dagre's typed layout exports.
* Reflection: Recommend a trusted browser bundle, not server-only chart screenshots, because the user requires live presentation interactions. A single SVG renderer and richText tooltips can avoid an HTML formatter surface; chart aria descriptions alone do not provide keyboard actions. Implement native controls/accessible data views that invoke the same chart actions. Dagre supplies geometry only; SVG semantics and focus remain application-owned. No helpers ran.

##### Wave 3: Contrarian

* Focus and questions: Challenge safety of declarative chart options, accessibility claims, CSP compatibility, server-only output, image URLs and unbounded graph/data volume.
* Evidence: W41 warns that ECharts does not sanitize every raw HTML/CSS/URL/callback option and that regex transforms can cause denial of service. W39 shows HTML automatic tooltips and enterable false defaults. W43 confirms aria.enabled and chart descriptions, correcting mixed handbook examples without assuming keyboard support. W44 distinguishes blocked style attributes/cssText from direct property changes. W45 requires applicable hover/focus content to be dismissible, hoverable and persistent. W42 shows data URLs are a transport, not a blanket safe-content guarantee.
* Reflection: Retain ECharts, but reject untrusted options and use trusted adapters, SVG/richText or native details, explicit keyboard equivalents and a tested CSP. Embed validated raster image bytes rather than accept arbitrary asset URLs or markup. Keep Dagre server-side and bound graph/data/image sizes. Static server-rendered SVG alone fails the confirmed live-interaction scope. No helpers ran.

##### Synthesis and Re-entry

| Material or claim | Evidence | Disposition | Rationale | User-facing effect |
|---|---|---|---|---|
| All selected categories with presentation interactions | D6-D7 | Accepted | Explicit user direction | F9 supersedes earlier small static catalog |
| ECharts modular SVG browser runtime, native controls, server-side Dagre geometry | W29-W40, W43 | Accepted recommendation | APIs fit requested chart and graph families without a full deck framework | F10 |
| Vega/Plotly as other chart runtimes | W19, W20, W28, W33 | Viable, not selected | No source proves they are inferior; ECharts modular/action API is a direct fit | Alternatives retained without speculative performance ranking |
| Raw ECharts options, function/HTML/CSS/URL passthrough | W39, W41 | Rejected | Violates constrained-generation boundary | F11 and explicit safe adapter contract |
| Chart aria metadata proves keyboard operation | W31, W37, W43 | Rejected | Descriptions and non-color encodings do not operate controls | Native keyboard controls and interaction-state evidence required |
| CSP/standalone portability already verified | W18, W25, W44 | Rejected | No project output exists to test | Browser validation marked not-run |
| Broad remote asset acquisition or live exploration | D3, D5, D7, W42 | Deferred outside recommended initial profile | Not required for one embedded presentation slide | Caller-provided raster assets; no implicit network or filesystem reads |

* Another complete three-wave cycle needed: No.
* Trigger or stop basis: Confirmed catalog and interaction depth have relevant authoritative APIs, types, alternatives and counter-evidence; remaining uncertainties require a concrete implementation/fixture or new user requirements rather than more generic sources.
* Readiness or revalidation effect: Ready for planning. Re-enter if an actual producer contradicts the contract, pinned-runtime CSP fails, timing forces asynchronous jobs, or remote assets/exploration/large data become requirements.

### Evidence Log

* Helpers: none.
| ID | Claim or finding | Source or location | Retrieved and version | Tool | Confidence | Notes |
|---|---|---|---|---|---|---|
| C4 | Services live under src and builder remains a placeholder | README.md `What this project does`, `Repository layout`; pyproject.toml `[tool.uv.workspace]` | not applicable | view | High | Current source supersedes previous services paths |
| C5 | TypeScript package is independently built with strict NodeNext types and official SDK | src/deck-builder/package.json `scripts`, `dependencies`; src/deck-builder/tsconfig.json `compilerOptions` | not applicable | view | High | SDK 1.3.0, Node >=22.9.0, npm, noEmitOnError |
| C6 | Builder validates text and immediately returns non-generation JSON | src/deck-builder/executor.ts `getDeckRequest`, `DeckBuilderExecutor.execute`; src/deck-builder/result.ts `DeckBuildResult` | not applicable | view | High | Cannot reuse as slide-plan parser or generator |
| C7 | Agent card, JSON-RPC handler, loopback listener and app/listener separation already exist | src/deck-builder/app.ts `createApp`, `DeckBuilderRequestHandler`; src/deck-builder/server.ts `server.listen` | not applicable | view | High | Unauthenticated local pattern is not production authorization |
| C8 | Router forwards parts and supports polling, but requires text on new routes | src/deck-router/src/deck_router/handler.py `RouterHandler.on_message_send`, `on_get_task` | not applicable | view | High | A data-only direct writer request is not a new router request |
| C9 | Existing generation-style LLM utility is Python Azure chat completions with optional parsed model | src/deck-router/src/deck_router/utils/llm.py `LLMClient.call_llm`; README.md `Reusable model utilities` | not applicable | view | High | Do not import Python into an independent TypeScript package |
| C10 | Supplied Node runs and npm launchers are available beside it | src/deck-builder/package.json `engines`; caller-supplied runtime `--version` | not applicable | PowerShell | High | Observed v26.13.1; no installation or model calls |
| C11 | Tracked application inventory has no slide planner, HTML writer or HTML template | README.md `Repository layout`; src/deck-builder/result.ts `DeckBuildResult` | not applicable | git ls-files and view | High | Absence limited to current tracked source; installed slide skill is guidance, not project code |
| C12 | Azure environment settings include endpoint, API key, deployment, API version and timeout | src/deck-router/src/deck_router/utils/settings.py `AzureSettings`, `_EnvironmentSettings` | not applicable | view | High | AZURE_OPENAI_TIMEOUT uses seconds; default 60; environment overrides dotenv, explicit settings override both |
| C13 | Existing tests verify A2A 1.0 wire form, explicit errors and root dotenv startup | src/deck-builder/tests/placeholder.test.ts `rpc`, mixed-parts test, dotenv start test | not applicable | view | High | Useful acceptance-test patterns, not executed in this research |
| C14 | Downstream discovery restricts JSON-RPC endpoint to configured origin | src/deck-router/src/deck_router/downstream.py `Downstream.discover`, `Downstream.connect` | not applicable | view | High | New writer can be called directly; no third automatic route exists |
| W13 | Official SDK 1.3.0 documents native A2A 1.0, Express integration and tasks | [A2A JavaScript SDK tagged README](https://raw.githubusercontent.com/a2aproject/a2a-js/v1.3.0/README.md) | 2026-11-25; v1.3.0 | web_fetch | High | Reverified independently of prior research |
| W14 | Azure supports schema-constrained structured output for Chat Completions and Responses | [Azure structured outputs](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/structured-outputs) | 2026-11-25; page updated 2026-08-24 | web_fetch | High | Output schema is not browser safety or visual correctness |
| W15 | Official JS client exports AzureOpenAI; timeouts/retries must be set intentionally | [OpenAI Node README](https://raw.githubusercontent.com/openai/openai-node/master/README.md) | 2026-11-25; mutable master | web_fetch | High | Defaults include retries and a long timeout; Azure/core type differences documented |
| W16 | zodResponseFormat plus chat.completions.parse provides a parsed schema result | [OpenAI Zod helper source](https://raw.githubusercontent.com/openai/openai-node/master/src/helpers/zod.ts) | 2026-11-25; mutable master | web_fetch | High | Structured JSON only; additional domain validation needed |
| W17 | SDK sample publishes task, working, artifact and terminal events with cancellation checks | [Tagged A2A sample executor](https://raw.githubusercontent.com/a2aproject/a2a-js/v1.3.0/src/samples/agents/sample-agent/agent_executor.ts) | 2026-11-25; v1.3.0 | web_fetch | High | Sample output logging/fallbacks not suitable to copy |
| W18 | iframe sandbox defaults restrict scripts and same-origin; allow tokens lift restrictions | [MDN iframe reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe) | 2026-11-25; living reference | web_fetch | High | Sandbox alone is not network blocking |
| W19 | Vega-Lite compiles declarative specs to Vega and supports SVG output tools | [Vega-Lite compilation](https://vega.github.io/vega-lite/usage/compile.html) | 2026-11-25; current docs | web_fetch | High | Declarative chart alternative, not a selected dependency |
| W20 | Vega has browser/server SVG use, but default expression evaluation conflicts with strict CSP | [Vega usage](https://vega.github.io/vega/usage/) | 2026-11-25; examples use Vega 6 | web_fetch | High | Interpreted evaluation exists; CDN examples are not offline output |
| W21 | A2A specifies modalities, task lifecycle and canonical data model separately from bindings | [A2A specification](https://a2a-protocol.org/v1.0.0/specification/) | 2026-11-25; 1.0.0 | web_fetch | High | Use tagged SDK types for exact TypeScript contract |
| W22 | Current published provider/schema versions and peer compatibility | [openai registry metadata](https://registry.npmjs.org/openai/7.59.0); [zod registry metadata](https://registry.npmjs.org/zod/4.6.7) | 2026-11-25; openai 7.59.0, zod 4.6.7 | PowerShell npm view | High | Read-only metadata; installation/type-check against these versions not performed |
| W23 | Dated Azure API uses AzureOpenAI; Azure v1 uses standard OpenAI with a different endpoint shape | [Tagged Azure SDK guide](https://raw.githubusercontent.com/openai/openai-node/v7.59.0/docs/azure.md) | 2026-11-25; v7.59.0 | web_fetch | High | Preserve current configuration rather than migrate silently |
| W24 | Strict schemas require supported JSON types; nullable required fields; Chat Completions parse remains supported | [Tagged structured outputs guide](https://raw.githubusercontent.com/openai/openai-node/v7.59.0/docs/structured-outputs.md) | 2026-11-25; v7.59.0 | web_fetch | High | Shape validation does not establish semantic reference validity |
| W25 | CSP controls resource loading; meta form has limits and is not a sanitizer | [MDN CSP guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP) | 2026-11-25; living reference | web_fetch | High | Defense in depth, not a standalone security guarantee |
| W26 | Azure client reads OPENAI_API_VERSION by default and timeout is milliseconds | [Tagged Azure client source](https://raw.githubusercontent.com/openai/openai-node/v7.59.0/src/azure.ts) | 2026-11-25; v7.59.0 | web_fetch | High | Pass repository AZURE_OPENAI_API_VERSION and seconds conversion explicitly |
| W27 | Handler supports blocking/nonblocking sends and synthesizes failure tasks/history on executor rejection | [Tagged default request handler](https://raw.githubusercontent.com/a2aproject/a2a-js/v1.3.0/src/server/request_handler/default_request_handler.ts) | 2026-11-25; v1.3.0 | web_fetch | High | Need safe boundary errors and intentional lifecycle contract |
| W28 | Vega View supports server-side static SVG and custom data loader | [Vega View API](https://vega.github.io/vega/docs/api/view/#view_toSVG) | 2026-11-25; living docs | web_fetch | High | Viable broader chart alternative; no dependency/runtime tested |
| W29 | ECharts supports selective charts/components/renderers and ComposeOption TypeScript types | [ECharts npm imports](https://echarts.apache.org/handbook/en/basics/import/) | 2026-11-25; current handbook | web_fetch | High | Must explicitly register SVGRenderer or CanvasRenderer |
| W30 | ECharts supports events and dispatchAction for highlight, tooltip and legend behavior | [ECharts events and actions](https://echarts.apache.org/handbook/en/concepts/event/) | 2026-11-25; current handbook | web_fetch | High | External-navigation/data-fetch examples are not desired behavior |
| W31 | ECharts aria support describes charts and adds non-color patterns | [ECharts accessibility](https://echarts.apache.org/handbook/en/best-practices/aria/) | 2026-11-25; current handbook | web_fetch | High for feature scope; mixed option spelling | Guide uses both aria.show and aria.enabled; check tagged source |
| W32 | Dagre computes node/edge positions and does not render | [Dagre wiki](https://github.com/dagrejs/dagre/wiki) | 2026-11-25; page edited 2026-11-05 | web_fetch | High | Node dimensions must be supplied; renderer and semantics remain application-owned |
| W33 | Plotly supports npm/local interactive JS rendering | [Plotly getting started](https://plotly.com/javascript/getting-started/) | 2026-11-25; page example 4.1.1 | web_fetch | High | Another runtime candidate, no measured bundle/performance comparison |
| W34 | SVG renderer is explicitly selectable and appropriate to moderate data counts; not universally fastest | [ECharts SVG versus Canvas](https://echarts.apache.org/handbook/en/best-practices/canvas-vs-svg/) | 2026-11-25; current handbook | web_fetch | High | Large scatter data may require different limits/renderer; benchmark later |
| W35 | esbuild bundles TypeScript/JS dependencies through its build API | [esbuild API](https://esbuild.github.io/api/#platform) | 2026-11-25; living docs | web_fetch | High | Build-time browser bundle; measured size/offline result not available |
| W36 | Native dialog supports showModal, close and Escape | [MDN dialog reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog) | 2026-11-25; living docs | web_fetch | High | Verify focus restoration and reachable close controls in actual output |
| W37 | Pointer functionality needs keyboard-equivalent operation | [W3C Understanding Keyboard](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html) | 2026-11-25; WCAG 2.2 understanding | web_fetch | High | Paraphrased; not a certification claim |
| W38 | Candidate dependency versions/licenses are published | [ECharts 6.1.0 metadata](https://registry.npmjs.org/echarts/6.1.0); [Dagre 3.1.3 metadata](https://registry.npmjs.org/@dagrejs/dagre/3.1.3); [esbuild 0.28.2 metadata](https://registry.npmjs.org/esbuild/0.28.2) | 2026-11-25; exact listed versions | PowerShell npm view | High | ECharts Apache-2.0; Dagre/esbuild MIT; esbuild Node >=18; no installs |
| W39 | Tagged ECharts tooltip richText works with SVG; automatic mode defaults to HTML | [ECharts TooltipModel](https://raw.githubusercontent.com/apache/echarts/6.1.0/src/component/tooltip/TooltipModel.ts) | 2026-11-25; 6.1.0 | web_fetch | High | Set explicit trusted tooltip mode; disallow arbitrary formatter/CSS |
| W40 | Dagre 3.1.3 exports typed Graph/layout and geometry types | [Dagre types](https://raw.githubusercontent.com/dagrejs/dagre/v3.1.3/dist/types/index.d.ts); [Dagre README](https://raw.githubusercontent.com/dagrejs/dagre/v3.1.3/README.md) | 2026-11-25; v3.1.3 | web_fetch | High | Layout-only dependency, not a diagram interaction library |
| W41 | ECharts does not sanitize all options and documents raw HTML/CSS/URL surfaces | [ECharts security guidelines](https://echarts.apache.org/handbook/en/best-practices/security/) | 2026-11-25; current handbook | web_fetch | High | User/model option passthrough is not safe |
| W42 | data URLs can embed bytes but are not intrinsically inert | [MDN data URL reference](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Schemes/data) | 2026-11-25; living reference | web_fetch | High | Validate raster media types and decoded contents, not a broad data: allowlist |
| W43 | Tagged chart aria implementation uses enabled and label.description and sets role/img labeling | [ECharts aria implementation](https://raw.githubusercontent.com/apache/echarts/6.1.0/src/visual/aria.ts) | 2026-11-25; 6.1.0 | web_fetch | High | Source resolves mixed aria.show/aria.enabled handbook guidance; no keyboard control implementation inferred |
| W44 | CSP style-src-attr blocks inline attributes/cssText, not direct style property assignments | [MDN style-src-attr](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/style-src-attr) | 2026-11-25; living reference | web_fetch | High | Test runtime style paths; do not claim a policy works before browser execution |
| W45 | Hover/focus content has applicable dismissal, hover and persistence requirements | [W3C Understanding Content on Hover or Focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html) | 2026-11-25; WCAG 2.2 understanding | web_fetch | High | Paraphrased; actual output/state evidence still required |

#### Contradictions and Conflicts

* Old research and semantic search reference services paths; current git inventory and direct reads show src paths. Current source wins.
* The current Azure SDK recommends newer v1/Responses for new configurations, while this repository uses dated Chat Completions settings. Tagged guides support both; preserve the user-confirmed existing settings and defer migration.
* Declarative chart syntax is not automatically CSP-safe or network-free. W20 and W28 distinguish default browser execution from controlled server-side SVG.
* Guessed legacy documentation URLs returned 404. Recovered via official README links and tagged v7.59.0 documents; no required source remains unavailable.
* ECharts handbook examples mix aria.show and aria.enabled. Tagged 6.1.0 source uses enabled and label.description; source-version evidence wins.
* The guessed ECharts AriaModel.ts path returned 404; tagged src/visual/aria.ts supplies the needed implementation evidence. No absence conclusion was inferred from the 404.
* Cycle 2's small static catalog no longer matches D6-D7. F9 preserves the superseded claim explicitly; F10-F11 own the current recommendation.

### Artifact Self-Check

* [x] Reader-first sections explain the result, discoveries, findings, alternatives, scope, decisions, risks and next step before the Research Record.
* [x] Q4-Q7 have answers at research-design level; the absent producer fixture and unexecuted runtime/model checks are explicit implementation evidence gaps.
* [x] F4-F11 each have one evidence state, practical implications, citations, confidence and limits; F9 records a superseded direction instead of presenting it as current.
* [x] C4-C14 identify workspace-relative sources and symbols/headings; W13-W45 identify public URLs, retrieval date and versions where available. Prior numbering is preserved.
* [x] Cycles 2 and 3 each record Wider, Deeper, Contrarian, distinct reflection, synthesis, dispositions and re-entry decision; no helper absence claim is unverified.
* [x] Posture, provenance, candidate areas, root/date/path, limits, extension choices, user answers and changed scope are preserved.
* [x] Convergence selects one recommendation and explains viable/rejected/deferred alternatives without unmeasured performance claims.
* [x] D3-D7 are resolved according to standalone user-owned participation; no acknowledgment-only question is required.
* [x] Research disposition, planning readiness, continuation, gates, further-research triggers and residual uncertainty are complete.
* [x] No secrets read or recorded; external material treated as data; writes confined to this research artifact; no implementation, installations or service starts occurred.
* Artifact self-check, not executable validation: source/API reads and read-only node/npm version/registry commands ran. No build, application tests, browser check, accessibility audit, live Azure request or performance measurement ran.
* Checked sections: all canonical sections and evidence/decision ID references.
* Missing or limited sections: No fabricated planner schema, implementation or generated HTML. The illustrative contract needs a real producer fixture during planning; exact capacity/deadline values and package integration remain downstream validation work.
