## Changing a dashed stroke's width turns its Style to "Custom" and leaves the dashes at the old width's lengths
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:41 (strokeDashEncoding), :172 (STROKE_LEAF `width` / `dash` leaves)
- scenario: in the properties panel, set Style to Dashed on a stroke of width 1 (`dash` is written as `dashForStrokeStyle('dashed', 1)`), then drag Width to 4. Only `data.stroke.width` is written; `dash` keeps the width-1 lengths. On the next read `strokeDashStyleOf(dash, 4)` matches no preset (tolerance is `w * 1e-3`), so Style reads `custom` (a disabled option) and the line draws dashes a quarter the size the preset calls for. The `dash` leaf's own description promises the opposite: "Dash lengths are multiples of the stroke width, so a style holds as the width changes." Nothing else in the tree rescales `dash` on a width change (`dashForStrokeStyle` has no other caller in core).
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts (a width encoding or a `settle` that rescales a preset dash when width changes), or packages/paint/src/paint.ts if the dash is stored as ratios
- size: function
- cause: dash stored as absolute lengths computed once from the width at write time
- confidence: likely

## Picking a different marker drops the marker's `size`
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:62 (markerEncoding.write)
- scenario: a stroke holds `markerEnd: { key: 'arrow', size: { px: 12 } }` (a `MarkerRef` per packages/paint/src/paint.ts:110, as authored or imported). Choosing "diamond" in the End select writes the bare string `'diamond'`, so the size is lost and the marker reverts to its default size. The change should keep `size` and swap only `key` (`{ key: 'diamond', size: … }`). `read` already unwraps the object form, so the panel never shows that a size was there.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts (one encoding per marker field so `write` can read the held ref from the stroke and keep its `size`)
- size: function
- cause: encoding shared by three fields, so write cannot see the field's held value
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
