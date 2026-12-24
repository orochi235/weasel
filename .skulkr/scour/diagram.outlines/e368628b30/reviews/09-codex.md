## Stadium content width drops abruptly when the box becomes square
- where: packages/diagram/src/outlines/flowchart.ts:107 (stadium.content)
- scenario: Widen a 99 × 100 terminator to 100 × 100. The usable width drops from about 92.8 to 35.4 as the long axis switches, despite the physical silhouette getting wider. This also defeats growToFit for a 95 × 5 slot with zero padding in an authored 100 × 101 stadium. Its floor is 100 × 5, and the first width correction crosses the orientation switch, worsening the width shortfall so growToFit stops.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyFit.ts
- size: function
- cause: axis switch selects incompatible content rectangles on either side of square
- confidence: sure

## An authored tall state bar places its label below the node after fitting
- where: packages/diagram/src/outlines/states.ts:54 (bar.boxForContent)
- scenario: Build a state bar with an edited label that needs 50 × 20 and an authored height of 100. Its computed floor is 50 × 26. Even with diagramScene's default 64px minimum width, the bar stays vertical and returns a zero-height content box at its bottom. growToFit tries adding height, makes no progress, and row layout starts below the node. A labeled vertical bar needs a label region or sizing that chooses the horizontal form.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyFit.ts
- size: design
- cause: tall bar has no label strip and height-only growth cannot create one
- confidence: sure

## The folder tab loses its top edge at ordinary narrow dimensions
- where: packages/diagram/src/outlines/storage.ts:95 (tabOf)
- scenario: Resize a folder to 30 × 80. The tab depth clamps to 15 and the tab width becomes zero, so two consecutive path vertices coincide and the folder has a triangular point where its tab's flat top belongs.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: tab-depth cap consumes the full width reserved for tab and shoulder
- confidence: sure

## A missing turned outline uses a different fallback from other missing names
- where: packages/diagram/src/outlines/table.ts:60 (resolveOutline)
- scenario: Register a non-symmetric replacement for rect, such as the trapezoid definition, then render a saved downward branch whose custom outline registration is absent. The warning says it paints as rect, but resolution wraps the rect fallback in a transpose. An ordinary missing outline uses the actual registered rect definition.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: recursive fallback applies the requested transform before confirming a base registration
- confidence: sure

## A registered outline can intercept another outline's turned form
- where: packages/diagram/src/outlines/table.ts:58 (resolveOutline)
- scenario: A downward demux uses the generated name ~turned:trapezoid. Register a separate outline under that accepted string, for example when restoring custom outline names from a saved diagram. The demux now uses the unrelated path and content sizing instead of the mirror of trapezoid, even though neither its symbol nor its base outline registration changed.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/symbolFlow.ts, packages/diagram/src/outline.ts
- size: design
- cause: generated transform names share the unrestricted user registration namespace
- confidence: sure

## Files read

packages/diagram/src/outlines/bpmn.ts
packages/diagram/src/outlines/figures.ts
packages/diagram/src/outlines/flowchart.ts
packages/diagram/src/outlines/fromD.ts
packages/diagram/src/outlines/modeling.ts
packages/diagram/src/outlines/network.ts
packages/diagram/src/outlines/participants.ts
packages/diagram/src/outlines/states.ts
packages/diagram/src/outlines/storage.ts
packages/diagram/src/outlines/table.ts
packages/diagram/src/outlines/transpose.ts
packages/diagram/src/outlines/types.ts

<!-- done: 5 findings, files read: 12 -->
