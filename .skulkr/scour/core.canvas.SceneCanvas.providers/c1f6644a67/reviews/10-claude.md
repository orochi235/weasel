## The stroke "Style" field stops reading as Dashed/Dotted once the width changes, contrary to its own description
- where: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts:41 (strokeDashEncoding) and :175 (STROKE_LEAF `dash` leaf)
- scenario: on a path with `stroke.width = 2`, pick Style → Dashed; the encoding writes the absolute array `dashForStrokeStyle('dashed', 2)` = `[6, 4]`. Then drag the sibling Width slider to 4. Only `stroke.width` is written; `dash` stays `[6, 4]`. On the next read `strokeDashStyleOf([6, 4], 4)` compares against `[12, 8]`, misses, and returns `'custom'`: the toggle now highlights the disabled "Custom" option and the line draws at half the dash scale it was given. The leaf's description says "Dash lengths are multiples of the stroke width, so a style holds as the width changes", but `Stroke.dash` is absolute (paint.ts:177–180) and nothing in the width write path rescales it (no width encoding, no settle). It should either rescale a preset dash when the width is written, or the description should stop promising it.
- evidence: read (paint.ts `dashForStrokeStyle`, `strokeDashStyleOf`, `Stroke.dash` doc; grep for a dash rescale on width writes found none in core's properties path)
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts (a `width` encoding that rescales a preset dash, or the description)
- size: function
- cause: dash stored absolute, style inferred relative to the current width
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

<!-- done: 1 findings, files read: 17 -->
