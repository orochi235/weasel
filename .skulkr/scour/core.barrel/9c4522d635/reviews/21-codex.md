## The path barrel hides the opcode type for the guaranteed coordinate-count overload
- where: packages/core/src/barrel/paths.ts:15 (pathCommandCoordCount)
- scenario: A consumer writing a path-command visitor imports the opcodes and coordinate-count helper from core. A visitor parameter annotated with the documented geom type `PathCommandCode` cannot import that type from core. Using `number` selects the overload that returns `number | undefined`, even when the visitor handles only the five declared codes.
- evidence: read
- severity: low
- fix: packages/core/exports.inventory.json
- size: line
- cause: missing type re-export for the narrow overload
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
<!-- done: 1 findings, files read: 15 -->
