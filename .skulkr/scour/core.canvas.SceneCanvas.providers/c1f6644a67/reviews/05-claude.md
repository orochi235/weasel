## `defaultNodeRouting` / `defaultNodeProperties` cover the shape-*tool* ids, so a `lasso` entry exists and `image`, `pen`, `pencil` have none
- where: packages/core/src/canvas/SceneCanvas/defaultNodeRouting.ts:31 (defaultNodeRouting), packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:285 (defaultNodeProperties)
- scenario: a consumer follows the doc ("Spread it into `<SceneCanvas routing>` when scene data carries a `kind` tag … each entry matches `data.kind === '<name>'`") and tags image nodes `kind: 'image'` and pencil strokes `kind: 'pencil'`. Both route as `'unknown'` and get no properties entry, because `KIT_SHAPE_KINDS` is `shapeKindsWhere(SHAPE_KINDS, 'tool')` (rect, ellipse, line, polygon, star, lasso). Meanwhile a `'lasso'` routing kind and a Fill/Stroke properties schema exist for a selection tool that never makes a node. Expected: the tables cover the kinds nodes are made of (`ShapeKind`), not the tool ids.
- evidence: read (packages/core/src/core/shapeKinds.ts:38-81)
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/defaultNodeRouting.ts, packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts, packages/core/src/core/shapeKinds.ts
- size: function
- cause: tool-id list used as node-kind list
- confidence: likely

## `inferredNodeProperties` gives a `group` node the Fill and Stroke editors
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:294 (inferredNodeProperties → shapeEntry('group'))
- scenario: WeaselDraw-style data (no `data.kind`), select a Cmd+G group: the properties panel shows Fill and Stroke blocks (from `shapeSchema`) for a node whose `group` kind paints nothing of its own; editing them writes `data.fill` / `data.stroke` onto the group with no visible effect. Expected: a group entry with Layout only (as `boolean` gets its own section, `group` should drop Appearance).
- evidence: read (shapeEntry applies the same `shapeSchema` to every name; `groupNodeRouting` matches `node.kind === 'group'`)
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts
- size: function
- cause: one schema for every inferred kind
- confidence: likely

## Files read
packages/core/src/canvas/SceneCanvas/ActionsProviderIfRoot.tsx
packages/core/src/canvas/SceneCanvas/CanvasKitProviders.tsx
packages/core/src/canvas/SceneCanvas/DepRegistryProviderIfRoot.tsx
packages/core/src/canvas/SceneCanvas/DevHuds.tsx
packages/core/src/canvas/SceneCanvas/PointerProviderIfRoot.tsx
packages/core/src/canvas/SceneCanvas/PresetComponents.tsx
packages/core/src/canvas/SceneCanvas/SceneCanvasInput.tsx
packages/core/src/canvas/SceneCanvas/SurfaceDeclarations.tsx
packages/core/src/canvas/SceneCanvas/actionProps.ts
packages/core/src/canvas/SceneCanvas/brushOverlay.ts
packages/core/src/canvas/SceneCanvas/builtinToolSets.ts
packages/core/src/canvas/SceneCanvas/canvasPassThrough.ts
packages/core/src/canvas/SceneCanvas/contributionFrameHooks.ts
packages/core/src/canvas/SceneCanvas/coordTrace.ts
packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts
packages/core/src/canvas/SceneCanvas/defaultNodeRouting.ts
packages/core/src/canvas/SceneCanvas/describePresets.ts

<!-- done: 2 findings, files read: 17 -->
