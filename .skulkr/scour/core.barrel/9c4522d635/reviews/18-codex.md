## Core's tile configuration exports omit the public TileBox type
- where: packages/core/src/barrel/canvas.ts:193 (TileDamage and TileOptions exports)
- scenario: A custom tiled layer collects its pending damage in a typed `TileBox[]` before returning it from `TileDamage.since()`. Importing `TileBox` alongside `TileDamage` from core fails because the barrel omits the type used by `since`, `reachPx`, `bounds`, and `over`. The documented tile API's box type should be nameable through the public entry that exposes those contracts.
- evidence: read
- severity: low
- size: line
- cause: incomplete re-export of tile contract types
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
