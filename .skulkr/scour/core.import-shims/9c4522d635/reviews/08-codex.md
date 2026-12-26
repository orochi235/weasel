## A worker that wraps the default painter cannot reuse its matching cull bounds from the worker entry
- where: packages/core/src/import-shims/render-worker.ts:15 (defaultDrawOne)
- scenario: A worker uses `serveSceneRender({ drawOne: (node, pose, view, ctx) => defaultDrawOne(node, pose, view, ctx) })` as the starting point for a custom painter and the page enables culling. The wrapper loses the automatic `defaultPaintBounds` selection because it has a different function identity. Supplying the matching bounds explicitly requires the main core barrel because the worker entry only exposes the draw half. The worker entry should expose both so a wrapper can keep culling and avoid bringing the page entry into its bundle.
- evidence: read
- severity: low
- fix: packages/core/src/import-shims/render-worker.ts
- size: line
- cause: draw and bounds helpers split across entry points
- confidence: sure

## The engine entry's boolean derivation ignores explicit clips on group operands
- where: packages/core/src/import-shims/engine.ts:70 (booleanOfChildren)
- scenario: A headless host imports only `@weasel-js/core/engine` and loads a boolean intersection with two coincident path operands, one nested in a group whose `clipFromPose` excludes that path. The documented result is empty, as in the clipped-operand case in `packages/core/src/canvas/booleanGroup.grandchildren.test.ts`. In the engine-only host, the clip reader remains the default function that always returns null, so the intersection contains the full path. The main canvas entry installs a reader that invokes the clip.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/booleanOfChildren.ts, packages/core/src/canvas/ownClip.ts
- size: function
- cause: explicit clip evaluation depends on canvas module initialization
- confidence: sure

## Files read

packages/core/src/import-shims/engine.ts
packages/core/src/import-shims/groups.ts
packages/core/src/import-shims/icons.ts
packages/core/src/import-shims/json.ts
packages/core/src/import-shims/math.ts
packages/core/src/import-shims/mesh.ts
packages/core/src/import-shims/ops.ts
packages/core/src/import-shims/patterns-builtin.ts
packages/core/src/import-shims/presets.ts
packages/core/src/import-shims/render-worker.ts
packages/core/src/import-shims/renderer.ts
packages/core/src/import-shims/routing.ts
packages/core/src/import-shims/test-seams.ts

<!-- done: 2 findings, files read: 13 -->
