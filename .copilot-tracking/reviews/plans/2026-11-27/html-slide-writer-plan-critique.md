<!-- markdownlint-disable-file -->
# RPI Plan Critique: Interactive HTML slide writer A2A service

## Metadata

* Task ID: html-slide-writer
* Critique date: 2026-11-27
* Plan: .copilot-tracking/plans/2026-11-27/html-slide-writer-plan.md
* Critique execution: Complete
* Critique depth: standard
* Depth provenance: skill default; no deep request
* Critique type: initial
* Earlier critique: not applicable

## Inputs and Criterion Boundary

* Caller requests a new self-contained TypeScript HTML slide writer endpoint under src, using JS frameworks/chart tooling.
* Plan scope: P04-P08, FR-007 through FR-013, NFR-005 through NFR-010, confirmed D4-D7 research choices and plan D8-D11.
* Evidence: .copilot-tracking/research/2026-11-25/html-slide-writer-research.md, especially F4-F11; task-linked current builder package/app/executor/server/tests, Azure settings/client and router discovery source evidence supplied by that research.
* Supplemental supplied evidence: official React static-markup reference and matching React/ReactDOM npm metadata recorded by the planner; Edge executable inventory.
* Assessment covers requirement-to-task coverage, architecture/evidence fit, dependency/tool/budget executability and material risks. It cannot prove dependency installation, rendered output, model availability or real assistive-technology behavior.
* Direct assessment in current context; no subagents or new research. Initial record written before any lens assessment.

## Lens Assessments

| Lens | Scope | Reasoning effort and source | Status | Candidates |
|---|---|---|---|---|
| Coverage | All requirements, task Goals/Requirements and confirmed direction | direct | Complete | 0 adopted; 0 rejected |
| Evidence | Research F4-F11, D4-D7, plan choices and task-linked supplied evidence | direct | Complete | 1 adopted: PC-001; 0 rejected |
| Executability | P04-P08 dependencies, environment, budgets and validation ownership | direct | Complete | 0 adopted; 0 rejected |
| Risk | Failure/data/code boundaries, side effects, resource/operating limits | direct | Complete | 0 additional adopted; image-integrity concern merged into PC-001; 0 rejected |

## Coverage Assessment

| Requirement, research, phase, or task ID | Coverage | Evidence or concern |
|---|---|---|
| FR-007 through FR-013 | Covered | Eight tasks connect all seven functional requirements to observable behavior and checks; all confirmed component and interaction categories appear |
| NFR-005 through NFR-010 | Covered | Strict build, resource boundaries, lifecycle limits, actual offline browser evidence, safe data/code boundaries and unchanged sibling tests have assigned owners |
| P04 through P08 | Covered | Five phases and eight task blocks; required task labels and all relative source links pass structural validation |
| Research D4-D7 and F4-F11 | Covered | Hybrid Azure selection, single slide, full category support and presentation interaction depth are preserved |
| P04-T02, NFR-006, research F10 | Partial | Dimension/signature checks do not establish that the complete supplied raster is decodable; PC-001 |
| Dependency graph and validation budget | Covered | P04 precedes provider/rendering; P07 joins them; P08 covers endpoint and browser evidence. Injectable rendering permits P05 development without premature P06 completion |

## Verdict

* Verdict: Revise.
* Rationale: One bounded planner-owned image-validation correction is needed. No Critical or High concern was found; confirmed scope, dependencies and evidence boundaries are otherwise credible for implementation.
* Severity counts: Critical 0; High 0; Medium 1; Low 0.

## Findings

<!-- rpi:critique id=PC-001 -->
### PC-001 [Medium]: Raster validation permits metadata-only parsing

* Related IDs: P04-T02, P08-T01, FR-010, NFR-006, research F10.
* Evidence: .copilot-tracking/plans/2026-11-27/html-slide-writer-plan.md, P04-T02 permits "image-size or another compatible maintained in-process PNG/JPEG dimension parser" while requiring validated image bytes and decoded dimensions. Research F10 requires actual MIME/byte/dimension validation and functional embedded images.
* Concern: A valid PNG/JPEG header can describe dimensions even when the remaining pixel data are corrupt or truncated. Signature and metadata extraction alone do not satisfy the intended valid-image boundary.
* Impact: Generation can label an embedded image valid and return succeeded HTML whose browser image fails to decode, requiring decoder/test rework.
* Smallest useful change: Require a complete bounded image decode before accepting the asset, with byte/pixel limits applied before expensive allocation where possible; include a valid-header/corrupt-body fixture. Select a maintained decoder rather than relying solely on metadata parsing.
* Action owner: planning parent.
* Exact resolving evidence: P04-T02 and the locked test ownership assign complete PNG/JPEG decoding and a corrupt-body rejection test while retaining the existing resource limits.
* Decision route: direct planner correction within the already-confirmed raster validation boundary.

## Strengths and Residual Risk

* The writer is a genuine sibling application, not an unexplained replacement of router/builder behavior.
* Model output is constrained to references; facts and chart semantics remain caller-owned.
* Offline browser evidence, keyboard equivalents, strict CSP, A2A safe-error handling and canonical/generated-source ownership have explicit tasks.
* Live Azure, real AT, multiple engines, producer integration and Mermaid preview limitations are explicitly retained, not counted as passed.

## Questions or Blocking Evidence Gaps

* None requiring a user response. PC-001 is within the existing raster-validation requirement.

## Limitations

* No application build, browser launch or provider request is part of this critique.
* Assessment is direct in the same planning context, not an independent subagent review. Four lens questions were applied sequentially without new research.
* No claims are made about the installed behavior of unresolved candidate dependencies.

## Recommended Next Action

* Highest-impact finding: PC-001, Medium.
* Action owner: planning parent.
* Smallest next action: require bounded complete raster decoding plus the focused corrupt-body case, record the disposition and finalize readiness without another critique.
* User response required: no.
