## An aligned annulus stroke puts the cutout border on the wrong side
- where: packages/core/src/affordances/annulusPaint.ts:90 (ringContours)
- scenario: Paint an ellipse with a fully enclosed rectangular cutout and a 4 px inner-aligned stroke. The stroke inks both sides of the cutout edge, including the hole. With outer alignment the cutout border disappears. Inner alignment should ink only the ring side, and outer alignment only the hole side.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the hole and exterior have the same winding under the nonzero fill rule used for stroke alignment
- confidence: sure

## The rotation band pinches to zero near ordinary selection corners
- where: packages/core/src/affordances/hitAffordanceRegions.ts:238 (annulusSemiAxes)
- scenario: Select an unrotated 200 × 200 shape at 100% zoom. The 24 px floor keeps the natural semi-axes of about 141.4 px. A point 5 px diagonally beyond a corner misses the rotate region, and the default 10 px paint inset leaves a conspicuous break at each corner. The advertised minimum outside the box should leave a band there as well.
- evidence: read
- severity: medium
- fix: packages/core/src/affordances/types.ts
- size: design
- cause: the floor measures from the extreme sides independently and never checks clearance at the corners
- confidence: sure

## The annulus hit extends beyond the visible polygon at high zoom
- where: packages/core/src/affordances/annulusPaint.ts:10 (annulusCommands)
- scenario: Zoom a filled, zero-inset annulus until its screen-space outer radius is 4,000 px and pan to an edge between sample vertices. The visible chord is about 2.14 px inside the true circle at its midpoint. The rotate cursor and press still work a full pixel beyond that visible edge.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/composeAffordanceLayer.ts
- size: function
- cause: the ellipse polygon has a fixed segment count regardless of its size on screen
- confidence: sure

## Path-edit hits survive when the view hides the edited path's layer
- where: packages/core/src/affordances/pathAnchors.ts:98 (editablePaths)
- scenario: Enter anchor-edit mode and hide the path's scene layer in one view. The path-editing overlay checks that view's layer gate and stops drawing the markers. The hit code adds the edited id back after the same view filters its selection, so the old anchor, control, and segment locations can still claim a press. Extension parts also skip the layer gate.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts, packages/core/src/canvas/useViewPicking.ts, packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts
- size: design
- cause: the path hit-state reader has no per-view gate for the edited node
- confidence: sure

## The Bend Segment binding and action use different segment reaches
- where: packages/core/src/affordances/pathAnchors.ts:197 (createPathAnchorAffordances)
- scenario: Set the Segment reach preference to 16 px and leave Anchor reach at its default 8 px. Start a drag 12 px from the middle of a long straight segment. The action's segmentUnder accepts that point, but the binding's required segment hit is absent because the outline region uses Anchor reach.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts, packages/core/src/interactions/actions/defaults/segmentUnder.ts
- size: design
- cause: the segment region uses the anchor hit radius instead of the segment reach
- confidence: sure

## Outline hitbox debug draws a zero-width box for a lane divider
- where: packages/core/src/affordances/composeAffordanceLayer.ts:152 (recordRegionHitbox)
- scenario: Enable hitbox debugging on a sequence of lanes in an axis-aligned diagram pool. A lane boundary claims points within 4 screen pixels of its line, but the reported box collapses to the line. The debug overlay should show the surrounding grab area.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the outline is reduced to its raw path bounds without the screen-space stroke hit radius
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
