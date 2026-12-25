## The view matrix export tells custom world-space layers to apply the camera twice
- where: packages/core/src/barrel/renderer.ts:46 (viewToMat3)
- scenario: A custom world-space RenderLayer follows the comment and wraps its draw output in a group transformed by viewToMat3(view). The layer stack's drawOneLayer path wraps the returned commands in the same view matrix. At 2× zoom the custom geometry scales 4× instead of 2×.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: The comment assigns the layer stack's coordinate conversion to the custom draw callback.
- confidence: sure

## The canvas font export says a baked atlas always wins over explicit canvas enrollment
- where: packages/core/src/barrel/renderer.ts:73 (registerCanvasFont)
- scenario: Register a regular baked atlas and explicitly enroll the installed family with registerCanvasFont, then draw a bold run without a matching atlas. The font resolver serves the canvas face before using a distant atlas variant, so an app relying on the stated atlas precedence gets different glyphs and metrics.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The comment omits weight and style matching from the precedence rule.
- confidence: sure

## The commit adapter export describes an adapter factory as an op applier
- where: packages/core/src/barrel/routing.ts:90 (defaultCommitAdapter)
- scenario: A consumer implementing applyOps for a nudge follows the comment and calls defaultCommitAdapter(scene) to perform the mutation. The factory returns scene readers and mutators without applying the nudge. The hook must pass the ops and adapter to scene.applyBatch for the pose to change.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The comment conflates constructing the mutation adapter with applying the batch.
- confidence: sure

## The outline export makes local-font permission sound necessary for bundled outlines
- where: packages/core/src/barrel/renderer.ts:92 (registerFontOutlines)
- scenario: An app ships a font file and calls registerFontOutlines with its bytes on a browser without local font access. The barrel says everything degrades to SDF without enableLocalFontOutlines. Bundled bytes can in fact supply outlines through loadFontOutlines, and a face with only outlines can render with no atlas at all.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The comment describes a restriction of local font discovery as a restriction of the outline tier.
- confidence: sure

## Files read

packages/core/src/barrel/canvas.ts
packages/core/src/barrel/chrome.ts
packages/core/src/barrel/editingSeams.ts
packages/core/src/barrel/icons.ts
packages/core/src/barrel/input.ts
packages/core/src/barrel/interactions.ts
packages/core/src/barrel/outlines.ts
packages/core/src/barrel/paint.ts
packages/core/src/barrel/paths.ts
packages/core/src/barrel/persistence.ts
packages/core/src/barrel/renderer.ts
packages/core/src/barrel/routing.ts
packages/core/src/barrel/scene.ts
packages/core/src/barrel/snap.ts
packages/core/src/barrel/viewport.ts

<!-- done: 4 findings, files read: 15 -->
