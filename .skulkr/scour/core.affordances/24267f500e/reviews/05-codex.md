## Incompatible shape and paint combinations typecheck and silently disappear
- where: packages/core/src/affordances/types.ts:109 (AffordanceRegion)
- scenario: A consumer changes a square-painted point handle to a rectangular hit area and keeps its square paint. The object still typechecks, but the region remains interactive while its paint is silently skipped. The shape and paint types should reject this combination and the equivalent annulus mismatch.
- evidence: read
- severity: medium
- fix: packages/core/src/affordances/composeAffordanceLayer.ts
- size: design
- cause: independent shape and paint unions
- confidence: sure

## Annulus boundary strokes break at rect–ellipse intersections
- where: packages/core/src/affordances/annulusPaint.ts:54 (annulusCommands)
- scenario: Set rx and ry to 50 and cut out an offset rectangle whose left edge crosses the circle at x=20. The ellipse run ends on a sampled chord while the rect run starts on the analytical circle. Even where the endpoints coincide, the renderer receives separate open subpaths and applies caps to each, so a dashed outline restarts and a thick butt-capped outline can show a notch where there should be a join.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: independently clipped and unjoined outline runs
- confidence: sure

## Rotation ring has no guaranteed minimum width around selection corners
- where: packages/core/src/affordances/hitAffordanceRegions.ts:208 (annulusSemiAxes)
- scenario: At 1×, a 200×200 selection's rotation handle supplies semi-axes of 100√2. With a 24px floor, max(100√2, 124) leaves both axes as supplied, so each corner still lies exactly on the ellipse. There is no usable outward band at the corner itself despite the specified screen-pixel floor outside the rect.
- evidence: read
- severity: medium
- fix: packages/core/src/affordances/types.ts
- size: function
- cause: axis-wise clamp ignores diagonal clearance
- confidence: sure

## An outline always beats nearby handles within the same affordance
- where: packages/core/src/affordances/hitAffordanceRegions.ts:99 (regionDistance2)
- scenario: A custom affordance returns a horizontal path outline with an 8px hit tolerance and a point handle centered 2px above the outline. Press 2.5px above the outline directly over the handle's center x. Both regions contain the press, but the outline gets a zero distance and beats the handle, whose center is only 0.5px away.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: constant zero outline distance
- confidence: sure

## Small corner handles consume the body under a sheared target frame
- where: packages/core/src/affordances/hitAffordanceRegions.ts:140 (pointRegionFrame)
- scenario: A 10×100 rectangle with local-to-world shear x′=x−2y, y′=y has tightly spaced top corners and ample height. The top-left resize handle drops its positive screen-x half. A point 1px across and 2px down in the body maps to (−3, 2) relative to that corner, falls in the retained half of the 8px square, and starts a resize. The retained half should lead outside the corresponding target edge so small bodies stay grabbable.
- evidence: read
- severity: medium
- fix: packages/core/src/affordances/composeAffordanceLayer.ts
- size: design
- cause: clipping against square axes instead of transformed body edges
- confidence: sure

## Extension debug hitboxes include fillet widgets suppressed at the current zoom
- where: packages/core/src/affordances/pathAnchors.ts:235 (extensionParts)
- scenario: Compose the returned path affordances into a layer with debug hitboxes enabled and edit a path whose fillet widgets overlap at the current zoom. Fillet marks and picking both cull overlapping widgets based on view scale, while the debug draw calls regions without scale and reports the suppressed widgets as hitboxes.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/types.ts, packages/core/src/affordances/composeAffordanceLayer.ts
- size: design
- cause: draw enumeration omits view scale
- confidence: sure

## Toggling provider isolation remounts the whole canvas subtree
- where: packages/core/src/WeaselProvider.tsx:48 (WeaselProvider)
- scenario: A host uses a setting to isolate an existing editor from the surrounding workspace. Changing isolate swaps the component type at the Deps boundary, so React unmounts the editor and all descendants, including consumer-owned local state such as an open property panel. Context ownership should change without remounting the editor subtree.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/DepRegistryProviderIfRoot.tsx, packages/core/src/canvas/SceneCanvas/ActionsProviderIfRoot.tsx, packages/core/src/canvas/SceneCanvas/PointerProviderIfRoot.tsx
- size: design
- cause: conditional provider component identity
- confidence: sure

## Composing a region into a registered layer drops its declared routing kind
- where: packages/core/src/affordances/composeAffordanceLayer.ts:91 (composeAffordanceLayer)
- scenario: A consumer registers a composed affordance whose region declares hitKind 'custom-handle', then uses a binding targeting that kind. The composed hit carries scratch, cursor, and claim metadata, but no kind, so the dispatcher sees the layer fallback kind and the binding misses. The same region routed through buildAffordanceAt reports the declared kind.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted hitKind-to-kind mapping
- confidence: sure

## Unturned corner handles clip the inward half when a view mirrors the x axis
- where: packages/core/src/affordances/hitAffordanceRegions.ts:146 (pointRegionFrame)
- scenario: Use an axis-aligned point region at the local left corner of a 10px-wide unrotated rectangle, with cornerOf.outward.x set to −1 and a horizontally mirrored view. The left corner now sits on the right of the body on screen. The code still retains negative screen-x offsets, so the handle covers the body and loses its outward hit area. The screen-side cut should follow the mirrored target edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: local outward sign used along an unturned screen axis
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

<!-- done: 9 findings, files read: 8 -->
