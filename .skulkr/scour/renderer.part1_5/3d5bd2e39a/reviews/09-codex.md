## The public renderer mesh subpath has no API reference description
- where: packages/renderer/src/mesh.ts:1 (mesh subpath entry)
- scenario: Build the API reference for `@weasel-js/renderer/mesh`. The entry TypeDoc selects is `src/mesh.ts`, which starts with a bare re-export. The description in `src/meshPaint/index.ts` belongs to that separate module and is not the public entry's description. The mesh subpath should have the description required by CONTRIBUTING.md.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: package documentation on the re-export target
- confidence: sure

## Placed line-painted marker outlines can render at a different width from the original marker
- where: packages/renderer/src/markerCommands.ts:146 (placedDraw)
- scenario: Register an open marker with a line-painted outline 4 marker units wide, then use it at `{ px: 1 }` under an x scale of 1.21 and a y scale of 1. Resolve with the default settings and render the placed marker commands under the same transform. The original renderer snaps the marker scale to 1 and draws the outline 4.4 px wide. The placed command carries `{ px: 4 }`, so the renderer snaps the outline again as an independent stroke and draws it about 3.92 px wide. The two paths should draw the same outline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent width quantization after flattening the placement
- confidence: sure

## Files read

packages/renderer/src/index.ts
packages/renderer/src/internal.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts
<!-- done: 2 findings, files read: 7 -->
