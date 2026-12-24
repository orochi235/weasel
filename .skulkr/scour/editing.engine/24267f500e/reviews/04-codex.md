## The binding sweep skips group-entry bindings built by the select preset
- where: packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:92 (Sweep.preset)
- scenario: Sweep the exported editing select preset. Its build callback creates the group-entry contribution, but the sweep visits only static contributions and ambient factories. Neither factory sweep adds createGroupEntryContribution, so the double-click entry and group-leave bindings evade the binding-id and collision tests.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: preset build contributions omitted
- confidence: sure

## A locked outlined mark remains a Pathfinder operand
- where: packages/editing/src/deps/sceneLeaves.ts:103 (createSceneBooleansAdapter.getOutline)
- scenario: Select an outlined text mark and an overlapping rectangle, then lock the text. The scene adapter still supplies the text outline because sourceOf checks frame invertibility and mark kind only. A locked path mark is excluded by leafPath in the same adapter. A caller previewing or applying the boolean directly through the exported adapter receives the locked text as a valid operand.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: outline fallback bypasses the path leaf editability checks
- confidence: sure

## Pasted SVG text is discarded alongside an unrelated file
- where: packages/editing/src/ingest/svgHandler.ts:108 (kitSvgHandler.handle)
- scenario: Drop a text/plain SVG alongside a PDF file on a canvas with the kit handlers. The SVG handler claims the text, no kit handler claims the PDF, and the SVG handler then drops its text because the original arrival contained a file. The supported SVG should still be inserted.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: any file is treated as the primary representation
- confidence: sure

## One corrupt clipboard flavor can suppress a usable copy
- where: packages/editing/src/ingest/weaselJsonHandler.ts:64 (kitWeaselJsonHandler.handle)
- scenario: A paste carries a custom weasel MIME with malformed JSON and a valid copy under the other MIME spelling. runIngest assigns both to this handler, which parses only the first string. The valid flavor is ignored. If the plain-text item is an ordinary SVG fallback, the early flag also prevents the SVG handler from inserting it.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: first match and early consumption before decoding
- confidence: sure

## A drop overwrites the cascade origin for the next clipboard paste
- where: packages/editing/src/ingest/weaselJsonHandler.ts:97 (kitWeaselJsonHandler.handle)
- scenario: Paste copied nodes, drop the identical weasel payload elsewhere on the same canvas, and paste again. The drop correctly uses its explicit point but stores the dropped nodes as the next cascade origin. The final paste appears next to the drop instead of continuing from the previous paste.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: drop writes the paste-only cache
- confidence: sure

## Range selection can reuse a click anchor from before an external selection change
- where: packages/editing/src/selection/useSelection.ts:83 (createSelection.applyClick)
- scenario: Click B and Shift-click D in a panel ordered A through E. A marquee or another writer replaces the selection, then restores [B, C, D]. Shift-clicking E still starts at B because the final ids match the saved ids. The documented rule for an externally set selection starts the new range at D.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: array equality substitutes for selection write history
- confidence: sure

## SVG text with an internal DOCTYPE subset is rejected
- where: packages/editing/src/ingest/svgHandler.ts:66 (sniffSvgText)
- scenario: Paste a valid SVG document as plain text with an internal DOCTYPE subset, such as an exported drawing that declares entities for repeated style values. The sniff stops at the first declaration's closing angle bracket inside the subset and then looks for the SVG root before reaching the actual end of the DOCTYPE. The same SVG is accepted by MIME when supplied as a file.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: DOCTYPE scan ignores internal subsets
- confidence: sure

## Files read

packages/editing/src/deps/presetDeps.tsx
packages/editing/src/deps/resizePolicy.ts
packages/editing/src/deps/sceneLeaves.ts
packages/editing/src/engine.ts
packages/editing/src/engineStandardActions.ts
packages/editing/src/groups.ts
packages/editing/src/icons.gen.ts
packages/editing/src/icons.table.ts
packages/editing/src/index.ts
packages/editing/src/ingest/ghost.ts
packages/editing/src/ingest/imageHandler.ts
packages/editing/src/ingest/kitHandlers.ts
packages/editing/src/ingest/svgHandler.ts
packages/editing/src/ingest/weaselJsonHandler.ts
packages/editing/src/integration/core/canvas/SceneCanvas/kitActionParams.allow.ts
packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx
packages/editing/src/integration/interactions/actions/pbt.fixture.ts
packages/editing/src/namedPresets.ts
packages/editing/src/presets.ts
packages/editing/src/selection/useSelection.ts
packages/editing/src/test-seams.ts
packages/editing/src/useStandardActions.ts

<!-- done: 7 findings, files read: 22 -->
