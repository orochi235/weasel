## Direct affordance hits discard exclusive gesture claims
- where: packages/core/src/affordances/types.ts:149 (AffordanceRegion)
- scenario: Return a region with `strength: 'exclusive'` and `claimedKinds: ['pointer']` from a preset's `SelectionChrome.affordances`. The canvas routes it through `buildAffordanceAt`, whose conversion hardcodes shared strength and drops the gesture list. Compose the same region into a registered layer and its hit preserves the claim, so the same pointer binding can reach through the chrome on the direct path only.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts
- size: function
- cause: claim metadata lost in direct hit conversion
- confidence: sure

## Extension grips lose their hit targets when only the selection overlay is removed
- where: packages/core/src/affordances/pathAnchors.ts:242 (extensionParts)
- scenario: On a SceneCanvas with `layers={{ selectionOverlay: null }}`, leave the path editing overlay enabled and edit a path with a visible poise grip. The overlay draws it under `path-edit.poise`, but the direct classifier tests that region id against the missing selection overlay. The still-visible grip cannot be grabbed. Hiding the path editing overlay or `path-edit.anchors` continues to gate both paint and hit.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts
- size: function
- cause: region chrome id used to infer the parent layer slot
- confidence: sure

## A pending segment drag can bend a different path from the one pressed
- where: packages/core/src/affordances/pathAnchors.ts:202 (createPathAnchorAffordances)
- scenario: Press the middle of path A's segment, then switch a controlled SceneCanvas path-edit host to path B before the pointer crosses the drag threshold. Put B's segment under the same point. The captured segment hit names A, but bendSegment reads the current editing id and resolves its segment again, so the drag previews and commits a bend on B. Anchor drags already validate the pressed target before starting.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/bendSegment.ts
- size: function
- cause: captured segment target ignored at drag start
- confidence: sure

## A covered Bézier control can intercept a press on the anchor painted above it
- where: packages/core/src/affordances/pathAnchors.ts:207 (createPathAnchorAffordances)
- scenario: Edit an open path `M0 0 C40 20 70 0 100 0 L40 20`. The first anchor's outgoing control lies at the last anchor. The overlay paints markers in walk order, so the last anchor's square covers the earlier control dot. The hit walk gives every control priority over every anchor, so pressing that square grabs the first anchor's outgoing control. Painting controls above anchors would make the existing control-first picking order visible.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/anchorMarkers.ts
- size: function
- cause: paint and hit orders disagree across marker kinds
- confidence: sure

## Files read

packages/core/src/WeaselProvider.tsx
packages/core/src/affordances/annulusPaint.ts
packages/core/src/affordances/composeAffordanceLayer.ts
packages/core/src/affordances/hitAffordanceRegions.ts
packages/core/src/affordances/index.ts
packages/core/src/affordances/pathAnchors.ts
packages/core/src/affordances/types.ts
packages/core/src/icons.gen.ts

<!-- done: 4 findings, files read: 8 -->
