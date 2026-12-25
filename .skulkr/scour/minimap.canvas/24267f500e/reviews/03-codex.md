## Embedded minimap freezes custom framing while the scene and size stay unchanged
- where: packages/minimap/src/createMinimapContribution.ts:156 (fitCamera)
- scenario: Supply a custom fit callback that reads the current selected node from a store and frames that node. Change selection and redraw at the same minimap size without editing the scene. The minimap continues framing the previous selection because the cache returns before calling the fit callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: built-in fit cache applied to caller-supplied callbacks
- confidence: sure

## Embedded minimap fits scene layers that its layer filter excludes
- where: packages/minimap/src/createMinimapContribution.ts:160 (fitCamera)
- scenario: Put nearby artwork and distant guides on separate scene layers. Use the documented layers callback to draw only the artwork layer. The default fit still includes the guides, shrinking or displacing the artwork despite their absence from the minimap.
- evidence: read
- severity: medium
- fix: packages/minimap/src/minimapMath.ts
- size: design
- cause: fit ignores the view's paint stack
- confidence: sure

## A pinch jumps back toward the old pan center when only the second finger moved
- where: packages/minimap/src/actions.ts:92 (createMinimapPanAction)
- scenario: Start a one-finger pan, hold that finger still, add a second finger, and move only the second finger outward. Lift it and move or release the first finger. The pinch moves the main camera's center, but the original pan never received a move while pinching, so its rebase flag is still false and it snaps back to centering on the first finger.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pan detects a pinch only on its own pointer's move
- confidence: sure

## Two embedded minimaps on one surface share the same zoom clamp
- where: packages/minimap/src/createMinimapContribution.ts:185 (createMinimapContribution)
- scenario: Install two contributions with distinct IDs, different inset bounds, and zoom maxima of 2 and 8. From scale 2, wheel up inside the minimap capped at 2. When the minimap capped at 8 registered last, both bindings resolve to its action and the first minimap zooms beyond its cap.
- evidence: read
- severity: medium
- fix: packages/minimap/src/actions.ts
- size: function
- cause: view-scoped bindings share IDs for actions that capture per-view configuration
- confidence: sure

## A detached marker can miss an aim change during mount
- where: packages/minimap/src/MinimapCanvas.tsx:167 (MinimapCanvasInner)
- scenario: Mount a minimap whose marker reads a subscribed aim source. Update the source in a sibling layout effect after the minimap renders, then leave the source idle. The first paint uses the old marker commands and the passive effect subscribes after the notification, so the outline stays stale until another render.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subscription installed after the render snapshot without a catch-up read
- confidence: sure

## Files read

packages/minimap/src/MinimapCanvas.tsx
packages/minimap/src/actionParamSchema.ts
packages/minimap/src/actions.ts
packages/minimap/src/createMinimapContribution.ts

<!-- done: 5 findings, files read: 4 -->
