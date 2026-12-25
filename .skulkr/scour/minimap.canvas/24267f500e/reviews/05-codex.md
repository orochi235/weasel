## Embedded minimap frames layers that its layer selector removes
- where: packages/minimap/src/createMinimapContribution.ts:160 (fitCamera)
- scenario: Display a small foreground drawing and a distant background object on separate scene layers, and use the minimap's layers callback to keep only the foreground. The view paints only that layer but fits both, leaving the actual drawing tiny. A scene fit should frame the layers the minimap paints, as the detached minimap does.
- evidence: read
- severity: medium
- fix: packages/minimap/src/minimapMath.ts
- size: design
- cause: fit and paint use different layer selections
- confidence: sure

## Embedded minimaps on one canvas share the same zoom action despite different limits
- where: packages/minimap/src/createMinimapContribution.ts:185 (createMinimapContribution)
- scenario: Install two minimap contributions with different ids and zoom limits on one SceneCanvas. The view-scoped bindings choose the right minimap but invoke the same registered action id, so the registry's winning registration supplies its limits to both minimaps.
- evidence: read
- severity: medium
- fix: packages/minimap/src/actions.ts
- size: design
- cause: per-view options captured by shared action ids
- confidence: sure

## Lifting the finger that owns a pan can snap away from the pinch result
- where: packages/minimap/src/actions.ts:107 (createMinimapPanAction)
- scenario: Begin a one-finger pan, add a second finger, spread the fingers by moving only the second finger, then lift the first finger. The recognizer commits the multitouch gesture before sending pointerup, clearing the pinch guard. The pan never received a move during the pinch, so it still has its old offset and recenters on the lifted finger, undoing the pinch's framing. The pinch result should survive release.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: pan sees only its own moves and samples a transient pinch flag
- confidence: sure

## Custom embedded fit can stay stale when shown poses move
- where: packages/minimap/src/createMinimapContribution.ts:153 (fitCamera)
- scenario: Supply the documented function fit to frame a chosen node using its currently shown pose. Animate the node with pose overrides while leaving the scene document and minimap size unchanged. The fit callback is never called again because the cache skips override and scroll generations for callbacks, so the node can leave the minimap frame.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: only the built-in live policy invalidates on shown changes
- confidence: sure

## Detached marker can miss a source update between render and subscription
- where: packages/minimap/src/MinimapCanvas.tsx:167 (MinimapCanvasInner)
- scenario: Mount a minimap, or switch it to a new marker source, in the same commit that the source canvas changes its controlled camera. If the camera publishes after the minimap reads it in render and before the minimap's passive effect subscribes, the outline stays at the old position until another render or source update. Marker hit testing reads the source live, so it can already be using the new outline.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: render-time snapshot is never checked after subscribing
- confidence: likely

## Files read

packages/minimap/src/MinimapCanvas.tsx
packages/minimap/src/actionParamSchema.ts
packages/minimap/src/actions.ts
packages/minimap/src/createMinimapContribution.ts

<!-- done: 5 findings, files read: 4 -->
