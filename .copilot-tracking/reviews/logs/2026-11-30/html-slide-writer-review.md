<!-- markdownlint-disable-file -->
# Review: Interactive HTML slide writer

## Executive Summary

* Assessment: Full task P04-P08 delivers the independent endpoint and portable renderer, with three material implementation defects remaining.
* Why this matters: Impossible requests can incur model cost, and valid caller identifiers/labels can produce incorrect detail or legend behavior.
* Review execution: Complete.
* Assessed outcome: Defects found.
* Severity summary: Critical 0; High 0; Medium 3; Low 0.
* Validation coverage: Supplied strict typecheck/build, seventeen Node tests, four offline Edge tests and seven unchanged-builder tests passed. Review inspected the tests and prior output; it executed no validation.
* Confidence and limitations: High confidence in the source-level failures described below. No new runtime reproduction was executed. Live Azure, external producer, real AT and other browser engines remain outside the supplied proof.

The assessment is a proposal. Parent Decision Record owns final decisions.

## What You May Not Know

Passing the recorded tests establishes behavior for the authored fixtures, not arbitrary combinations of otherwise valid labels and IDs. The new findings are source-level gaps absent from those cases. No implementation was changed during Review.

## Findings and Proposed Routes

<!-- rpi:review id=RV-001 -->
### RV-001 [Medium]: Impossible plans still trigger Azure selection

* Related scope: P04-T02, P05-T01, FR-008, NFR-006.
* Expected behavior: Unsupported input and layout capacity fail before provider work.
* Observed evidence: src/html-slide-writer/contracts.ts `validatePlan` checks reference count only against the global six-component limit. `validateSpec` alone enforces selected layout capacities and header/prose fit. src/html-slide-writer/generator.ts `work` calls `provider.select` between those validators.
* Concrete case: Six short text components with allowedLayouts containing only title-body pass plan validation, although title-body permits at most two components. Every possible provider selection must fail afterward. An over-height storyline likewise reaches selection first.
* Impact: An explicitly invalid request incurs unnecessary model cost/latency and can report provider/configuration failure instead of the deterministic invalid-plan error.
* Resolution condition: Plans with no feasible allowed layout, and selection-independent fit failures, reject with invalid-plan before any provider invocation; focused tests assert zero selection calls for these cases. Preserve normal provider choice among feasible layouts.
* Proposed destination: rpi-implement.
* Smallest useful next action: Add pre-selection feasibility validation and focused fake-provider tests.

<!-- rpi:review id=RV-002 -->
### RV-002 [Medium]: Display labels are used as chart series identity

* Related scope: P06-T02, P08-T02, FR-008, FR-011.
* Expected behavior: Independently identified numeric fields retain independent series visibility and synchronized native controls.
* Observed evidence: src/html-slide-writer/contracts.ts permits distinct field IDs with identical labels. src/html-slide-writer/browser.ts assigns each bar/line series `name` from the field label and toggles legends by that name. src/html-slide-writer/render.tsx also derives each native legend token from the label.
* Concrete case: Two numeric fields with IDs actual and forecast and the shared label Revenue pass both validators. Both legend buttons dispatch legendToggleSelect for Revenue and both series share that identity.
* Impact: A caller cannot independently hide/show those series; native controls and visual meaning collapse two valid fields into one legend identity.
* Resolution condition: Distinct field IDs remain independently addressable even when display labels match. An offline browser test toggles one of two equal-label series and verifies the other remains visible and independently represented.
* Proposed destination: rpi-implement.
* Smallest useful next action: Separate stable series identity from caller-owned display labels and test duplicate-label input.
* Dependency confirmation: node_modules/echarts/lib/component/legend/legendFilter.js filters each series using isSelected(series.name), confirming equal-name series share visibility.

<!-- rpi:review id=RV-003 -->
### RV-003 [Medium]: Generated template IDs collide for valid caller IDs

* Related scope: P04-T02, P06-T01, P08-T02, FR-008, FR-011.
* Expected behavior: Details and table-row inspection resolve their intended caller-owned facts; valid distinct source IDs must not produce ambiguous DOM targets.
* Observed evidence: src/html-slide-writer/render.tsx `DataTable` generates template IDs as prefix-row-rowId, while `renderSlide` generates component-detail template IDs as referenceId-details. contracts.ts validates source IDs separately, not the derived DOM namespace. browser.ts `open` resolves the first document.getElementById match.
* Concrete case: A table reference foo with row bar-details produces foo-row-bar-details. A distinct text reference foo-row-bar produces the identical ID for its Details and source template. Both are legal ASCII source tokens and satisfy the two-component title-body capacity. With the table ordered first, the text's Details and source button opens the table row's facts instead of its own details.
* Impact: Valid input can silently display the wrong content/source in a detail surface, despite successful generation and valid required-reference coverage.
* Resolution condition: Generated target identities are collision-free across component and row template namespaces for valid source IDs. A regression with the concrete IDs verifies each details/row button resolves its own content.
* Proposed destination: rpi-implement.
* Smallest useful next action: Introduce unambiguous generated DOM identities and focused offline detail-target tests without changing caller facts.

## Parent Decision Record

### Current Disposition

* Based on events: RD-001, RD-002, RD-004, RD-006, RD-008, RD-009, RD-010, RD-011.
* Review execution: Complete.
* Final outcome: Defects found. Three Medium implementation defects remain despite completion of the planned implementation and supplied passing tests.
* Finding decisions and next actions: RV-001, RV-002 and RV-003 accepted for later rpi-implement. Implementer owns pre-provider feasibility/zero-call tests, independent series identity/offline toggle tests and collision-free DOM detail targets/regressions. No fixes executed by Review.
* Decisions still needed: None. User-owned walkthrough completed for all three findings.

### Decision History

| Event | Subject | Decision source | Status or value | Proposed destination | Final destination | Owner | More information needed | Smallest next action | Rationale |
|---|---|---|---|---|---|---|---|---|---|
| RD-001 | participation | standalone user invocation | user-owned | none | none | user | none | Compare evidence | No automatic parent; standard depth by default |
| RD-002 | execution | reviewer evidence comparison | Complete | none | none | reviewer | none | Resolve finding routes | Every material task/requirement/update/critique and supplied validation boundary assessed once |
| RD-003 | walkthrough | review protocol | in-progress; RV-001 pending | rpi-implement | pending | user | none | Decide RV-001 route | Three verified findings; one question per item |
| RD-004 | RV-001 | user | accepted | rpi-implement | rpi-implement | implementer | none | Reject infeasible plans before selection; prove zero provider calls | User chose suggested action; Defects found remains until corrected |
| RD-005 | walkthrough | review protocol | in-progress; RV-001 decided, RV-002 pending | rpi-implement | pending | user | none | Decide RV-002 route | Persisted preceding answer before next finding |
| RD-006 | RV-002 | user | accepted | rpi-implement | rpi-implement | implementer | none | Preserve independent equal-label series visibility and test it offline | User chose suggested action; Defects found remains until corrected |
| RD-007 | walkthrough | review protocol | in-progress; RV-001/RV-002 decided, RV-003 pending | rpi-implement | pending | user | none | Decide RV-003 route | Persisted preceding answer before next finding |
| RD-008 | RV-003 | user | accepted | rpi-implement | rpi-implement | implementer | none | Make detail targets collision-free and verify the concrete caller IDs | User chose suggested action; Defects found remains until corrected |
| RD-009 | walkthrough | user responses and review protocol | completed; RV-001/RV-002/RV-003 decided; none remaining | none | none | user | none | Finalize disposition | All actionable findings individually presented and accepted |
| RD-010 | outcome | reviewer synthesis of evidence and accepted routes | Defects found | rpi-implement | rpi-implement | reviewer | none | Return review record and corrections | Complete review, three accepted Medium defects; no unresolved evidence blocker |
| RD-011 | continuation | standalone review boundary | accepted implementation handoff; not invoked | rpi-implement | rpi-implement | user then implementer | none | Invoke /hve-core:rpi-implement against this record | Review remains read-only; no new review is implied after remediation |

## Validation Evidence

| Command or evidence | Scope | Status | Summary |
|---|---|---|---|
| npm run typecheck and build | Writer | Passed, supplied | Implementation output and changes record report strict checks; tsconfig retains strict/noEmitOnError and full declarations |
| npm test | Writer | Passed, supplied | Seventeen Node tests; contract/provider/render/wire/lifecycle coverage inspected |
| npm run test:browser | Writer | Passed, supplied | Four Edge tests; standalone copied HTML, offline/request monitoring, six families/both themes, three layouts, keyboard/pointer/focus/contrast |
| npm test | Existing builder | Passed, supplied | Seven tests; current changed-file inventory contains no sibling modifications |
| Live Azure | Writer | Skipped | No opt-in, no paid calls; SDK fetch fakes do not prove deployed model capability |
| Real AT and multiple engines | Writer | Unavailable in supplied proof | Explicit accepted evidence boundary, not a demonstrated defect |
| Fresh validation during Review | Full task | Skipped | Read-only evidence comparison; no builds, test artifacts, services or model calls |

## Risks, Blockers, and Residual Work

* Blockers: None to completed comparison.
* Remaining review work: None. User-owned route decisions for RV-001 through RV-003 are complete; no automatic continuation.
* Remaining active implementation: Plan markers are checked, but the reviewed result requires the corrections proposed in those findings before conformance can be claimed.
* Residual boundaries: Live Azure, real planner, real AT and other browser engines were explicitly excluded from default proof.

## Review Record

### Scope and Evidence

* Task ID: html-slide-writer.
* Review date: 2026-11-30.
* Review scope: Full task P04-P08; FR-007 through FR-013 and NFR-005 through NFR-010.
* Review depth and provenance: standard; skill default.
* Candidate identity: Current uncommitted src/html-slide-writer package and directly related root README changes.
* Review execution: Complete.
* Helper use: None; direct comparison.
* Plan: .copilot-tracking/plans/2026-11-27/html-slide-writer-plan.md
* Plan critique: .copilot-tracking/reviews/plans/2026-11-27/html-slide-writer-plan-critique.md
* Changes: .copilot-tracking/changes/2026-11-27/html-slide-writer-changes.md
* Research: .copilot-tracking/research/2026-11-25/html-slide-writer-research.md

### Opening Review State

* Interpreted goal: Compare the completed independent TypeScript A2A writer against its approved contracts and recorded verification.
* Evidence readiness: All five phases/eight tasks checked, changes entries and handoff reconciled; PC-001 resolved; no declared blockers.
* Acceptance basis: Plan-local FR/NFR contracts, task requirements, confirmed D8-D11 and bounded full raster decoding.
* First comparison boundary: Source, tests, public docs, supplied validation and task evidence; no paid calls, source mutation or fresh validation.
* Active read-only boundary: Only this review record may be written.
* Authority: Reviewer compares and records proposals; user owns actionable route decisions.
* Initial blockers: None.

### Acceptance and Change Coverage

| Requirement or scope | Implementation and validation evidence | Assessment | Finding or rationale |
|---|---|---|---|
| P04-T01; strict contract, FR-007/008/010, NFR-005 | contracts.ts strict schemas/inferred types and six canonical examples; contracts.test.ts | Met with exceptions below | Required reference coverage and types enforced |
| P04-T02; resource semantics, NFR-006 | contracts.ts validatePlan/validateSpec and boundary tests | Gap | RV-001: layout-invalid plans reach provider |
| PC-001; full raster integrity | contracts.ts Sharp metadata plus raw decode, warning/pixel limits; contracts.test.ts corrupt-body tests | Met | Not metadata-only acceptance |
| P05-T01; FR-009/012, NFR-007/009 | provider.ts explicit Azure parsing/no retries/minimal context; generator.ts deadline/abort/digests/result statuses; provider.test.ts | Met within supplied evidence | No live deployment capability claim |
| P06-T01/T02; FR-010/011 | render.tsx native/flow markup and browser.ts chart/controller state; browser.test.ts | Gap | RV-002: duplicate display-label series identity |
| P06-T01; FR-008/011 | render.tsx derived template IDs; browser.ts open | Gap | RV-003: otherwise-valid reference and row IDs alias DOM targets |
| P06 packaging; FR-012, NFR-009 | render.tsx escaped React markup, raw-text JSON escaping, hash CSP, embedded assets/digests; build.mjs single IIFE and license/NOTICE collection; render/browser tests | Met in assessed boundary | No arbitrary caller options/code/URLs or default remote runtime dependency; no broader security certification |
| P07-T01; FR-007/009/012, NFR-007 | app.ts WriterHandler/card/body limit/AsyncLocalStorage, executor.ts direct safe Message errors/active slot, server.ts loopback/shutdown; a2a.test.ts | Met in assessed boundary | Direct data-only context-preserving request, unsupported workflows, body limit, safe failure/busy/reset/disconnect/shutdown covered |
| P08-T01; NFR-005/006/007/009/010 | Five focused test sources, package.json scripts/lock/tsconfig, supplied results | Met with finding-specific gaps | Tests omit zero-call feasibility and identity-collision regressions; no missing result is treated as proof of failure |
| P08-T02; FR-013, NFR-008/010 | README.md directly related diff; package README/notices; browser.test.ts and supplied Edge results | Met within fixture boundary | Public native envelope/setup/limits/errors and evidence boundaries documented; no live Azure/AT claims |
| D4-D7 and D8-D11 | Research confirmed hybrid/single slide/catalog/presentation-only choices; plan and isolated source package | Preserved | No planner, PPTX, router dispatch or editor scope expansion |
| Dependency/fit/runtime implementation updates | Changes record Implementation-Time Plan Updates; pinned Dagre in package.json/lock, Sharp decode, validateSpec, renderer/browser/build and supplied validation | Justified with exceptions | Dependency compatibility choice, notices/digests and native-controller model stay within scope; RV-001/002/003 are defects, not approved divergence |
| Business Alignment | Plan-local requirement IDs only; changes Business Alignment None | Not applicable | No cited BRD, PRD or ADR and no source-owner alignment finding |

### Critique and Follow-Up Assessment

* Latest critique: PC-001 disposition is supported by complete Sharp raw decode and corrupt-body rejection tests. Historical Revise verdict is preserved; no second critique was required.
* Material revisions: Dagre compatibility selection, bounded Sharp decode, conservative fit guards, image flex correction, native controller state and extra license notices remain within approved architecture. Source and supplied test evidence support their rationale.
* Dependent-work pause assessment: No supplied evidence of a significant unresolved decision or premature resumption; earlier phases have matching changes entries. Findings identify implementation gaps rather than a user-authorized deviation.
* Justification assessment: Accepted independent endpoint, single-slide hybrid and offline interaction boundaries are retained. The plan's universal pre-provider and identity-preservation contracts still require the listed fixes.

| Follow-up item | Why outside immediate scope | Owner or next action | Assessment and route |
|---|---|---|---|
| None declared in plan/changes | Not applicable | None | Parity confirmed; no residual item silently promoted into an active task |
| Accepted proof limits | Live Azure requires opt-in; no actual producer; real AT/other engines excluded | User/future integration owner if broader claims are needed | Remain explicit limits, not new actionable review findings |

### Reviewer Self-Check

* [x] All P04-P08 task contracts, FR-007 through FR-013, NFR-005 through NFR-010, material updates, critique disposition, validation state and empty follow-up/blocker inventories assessed.
* [x] Three substantive findings have stable IDs, expected/observed behavior, concrete source-traced cases, severity, resolution conditions and one proposed route each.
* [x] Complete comparison is distinguished from Defects found assessment and pending user route decisions.
* [x] Source-level failures are distinguished from supplied passed tests and explicitly unassessed runtime/deployment boundaries.
* [x] Standard review stayed within the supplied boundary; no subagents, second pass, cosmetic findings or new research.
* [x] Only this record was written; no source/plan/critique/research/changes mutation, no validation execution and no external posting.
* Checked boundary: Entire independent writer source, all five test sources/six examples, package/build/export configuration, public docs, plan/critique/changes and relevant research F7-F11/D4-D7.
* Missing or limited evidence: No new runtime reproduction for RV cases, no live Azure/actual producer/real AT/other browser engines; these limits do not invalidate the deterministic source traces.
