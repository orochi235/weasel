## A region can declare built-in paint that silently disappears
- where: packages/core/src/affordances/types.ts:116 (AffordanceRegion)
- scenario: A custom affordance migrates a point handle to a rectangular hit area and keeps its square paint. The object still typechecks, but the region claims presses with no visible handle. The type should reject the incompatible shape and paint combination. An annulus paint on a non-annulus shape has the same issue.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/composeAffordanceLayer.ts
- size: design
- cause: independent shape and paint unions
- confidence: sure

## An outline hit beats a closer handle within a mixed affordance
- where: packages/core/src/affordances/hitAffordanceRegions.ts:99 (regionDistance2)
- scenario: A custom path-edit affordance lists a horizontal outline at y=5 and a point handle at (0,0), both with an 8 px hit radius at unit scale. A press at (1,0) is 5 px from the outline and 1 px from the handle. The outline scores zero and wins despite the nearest-region rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline distance hard-coded to zero
- confidence: sure

## Changing provider isolation remounts the entire canvas subtree
- where: packages/core/src/WeaselProvider.tsx:46 (WeaselProvider)
- scenario: An editor changes a mounted canvas from shared to isolated state by toggling the boolean prop. React sees the dependency provider change component type, unmounts the canvas and its descendants, and discards their local state and focus. Changing which registries children see should preserve the mounted canvas, as ToolsScope already does when switching its own slot.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/DepRegistryProviderIfRoot.tsx, packages/core/src/canvas/SceneCanvas/ActionsProviderIfRoot.tsx, packages/core/src/canvas/SceneCanvas/PointerProviderIfRoot.tsx
- size: design
- cause: provider element types depend on isolate
- confidence: sure

## The annulus stroke has broken joins where the inner rect crosses the outer ellipse
- where: packages/core/src/affordances/annulusPaint.ts:54 (annulusCommands)
- scenario: Paint a circle of radius 100 with a cutout covering x from 30 to 130 and y from -110 to 110. The remaining filled shape has a single closed boundary. The stroke emits an open ellipse arc and an open vertical segment with separate caps where a joined corner should be. The endpoints also differ because one is clipped against the sampled polygon and the other against the analytic ellipse. A wide butt-cap stroke visibly breaks at the corners.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independently clipped and stroked boundary runs
- confidence: sure

## The rotate band's minimum thickness vanishes near large selection corners
- where: packages/core/src/affordances/hitAffordanceRegions.ts:204 (annulusSemiAxes)
- scenario: Select a 200 by 200 square at unit zoom with the default rotation affordance. The semi-axes remain about 141.42 because the 124 px axis floors are smaller. Along the corner diagonal, the ellipse meets the inner rect exactly. A point at local (101,101) relative to the center misses, although it is less than 2 screen pixels outside the selection and the requested minimum band is 24 pixels.
- evidence: read
- severity: medium
- fix: packages/core/src/affordances/types.ts
- size: function
- cause: axis-only clamp does not cover the expanded rectangle
- confidence: sure

## Debug hitboxes can show extension widgets that cannot be hit at the current zoom
- where: packages/core/src/affordances/composeAffordanceLayer.ts:68 (composeAffordanceLayer)
- scenario: Turn on hitbox debugging for a path with nearby fillet widgets and zoom out until their screen-space centers crowd each other. The extension's regionsAt passes the scale to filletWidgets, which suppresses the overlapping widgets just as its paint does. The debug draw calls regions without the scale, so it still records the suppressed widgets' hitboxes.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/pathAnchors.ts, packages/core/src/affordances/types.ts
- size: design
- cause: region enumeration for drawing has no view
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

<!-- done: 6 findings, files read: 8 -->
