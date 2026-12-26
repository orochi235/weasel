## The core cursor exports omit the types for forwarding sizing and glyph options

- where: packages/core/src/barrel/renderer.ts:112 (cursorFor, CursorGlyphSpec)
- scenario: A tool author using the cursor API from core extracts a generic helper that forwards `cursorFor` options by glyph name, or shares the sizing portion of a glyph spec between tools. The cursor guide says core passes through these functions and their types, but core does not export `CursorForOptions` or `CursorSizing`. The generic `CursorForOptions<Name>` annotation preserves the check that only slotted glyphs accept a mark.
- evidence: read
- severity: low
- fix: packages/core/exports.inventory.json
- size: line
- cause: incomplete named re-exports
- confidence: sure

## The core outline-font registration export omits its documented options type

- where: packages/core/src/barrel/renderer.ts:82 (registerFontOutlines)
- scenario: An app using core's font registration builds a typed options object for a face before calling `registerFontOutlines`. The font guide names `RegisterFontOutlinesOptions` and the function accepts it, but the core entry that re-exports the function and its neighboring outline types cannot import that options type. The app must reach into the font package or derive the type from the function signature.
- evidence: read
- severity: low
- fix: packages/core/exports.inventory.json
- size: line
- cause: incomplete named re-export
- confidence: sure

## A tree-shaken registry-only import can lose the built-in node painters

- where: packages/core/src/barrel/canvas.ts:57 (createNodeShapes, defaultNodeShapes, nodeShapesOf)
- scenario: A painter inspector bundles an entry that imports only `defaultNodeShapes` from core and reads `defaultNodeShapes.entries()` to list built-in painters before mounting a canvas. The binding comes from `nodeShapeRegistry.ts`, but the callback that fills the built-in tiers is installed at the top level of `NodeShape.ts`. A consumer bundler honoring core's sideEffects list can follow the re-export and drop that evaluation. The registry then returns an empty list instead of including the kit painters.
- evidence: read
- severity: medium
- fix: packages/core/package.json, packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapeRegistry.ts
- size: function
- cause: registry initialization sits behind a tree-shakeable forwarding module
- confidence: likely

## A minimal core import can lose boolean operands' outlines and clips

- where: packages/core/src/barrel/scene.ts:114 (booleanOfChildren)
- scenario: A bundled scene exporter imports `booleanOfChildren` from core and evaluates a union over ordinary rect dependencies. The render-free export can retain the boolean evaluator while dropping the top-level reader installation in `NodeShape.ts` and `ownClip.ts`. Without those readers, ordinary rect dependencies only supply their null derived paths, and a group operand whose children do supply paths is evaluated without its clip. The resulting union depends on whether another retained import brought in the canvas modules.
- evidence: read
- severity: medium
- fix: packages/core/package.json, packages/core/src/core/scene/booleanOfChildren.ts, packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/ownClip.ts
- size: design
- cause: public boolean evaluator relies on unrelated module evaluation to install its readers
- confidence: likely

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
