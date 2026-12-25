## The documented sameView comparison is missing from the core entry
- where: packages/core/src/barrel/viewport.ts:28 (view exports)
- scenario: A controlled canvas host follows the view guide and imports sameView from @weasel-js/core to compare two camera snapshots. The import fails because the barrel omits the comparison defined in core/viewport/view.ts.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing named re-export
- confidence: sure

## The documented worldPerPxOf conversion is missing from the core entry
- where: packages/core/src/barrel/viewport.ts:78 (viewportWorldRect export)
- scenario: A custom overlay follows the view guide and imports worldPerPxOf from @weasel-js/core to convert a CSS pixel to world distance on a flipped axis. The import fails because the barrel exports viewportWorldRect from that module and omits worldPerPxOf.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing named re-export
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

<!-- done: 2 findings, files read: 15 -->

