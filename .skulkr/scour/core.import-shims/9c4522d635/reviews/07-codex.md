## Boolean groups lose ordinary shape operands when loaded through the engine entry alone
- where: packages/core/src/import-shims/engine.ts:70 (booleanOfChildren)
- scenario: Load a scene whose boolean group unions two ordinary rectangular marks, using only the engine entry, then resolve the group's derived path. Those marks have poses but no derived paths, so both operands are discarded and the group returns null. Loading the same scene through the main entry installs the built-in silhouette reader and produces the union. The built-in boolean should resolve the rectangles in either host, independent of whether painter code was imported.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/booleanOfChildren.ts, packages/core/src/canvas/NodeShape.ts
- size: design
- cause: built-in boolean geometry depends on a painter module's initialization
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

<!-- done: 1 findings, files read: 13 -->
