## Cross-container grid snapping invents a world lattice from matching local pitch
- where: packages/guides/src/sources/grid.ts:70 (gridSnapSource)
- scenario: Select children across two containers with identical 10-unit grids, one at x=3 and the other at x=7. Their local line definitions stringify identically, so the selection snaps to world x=0,10,… even though neither displayed grid has those lines. Compare the actual frames and origins before offering a shared lattice.
- evidence: read
- severity: medium
- fix: packages/guides/src/sources/grid.ts
- size: function
- cause: local rules compared without their frames
- confidence: sure

## Snap target filters stay stale during a drag
- where: packages/guides/src/sources/targets.ts:51 (cachedPerScene)
- scenario: A caller's filter accepts only shapes of the currently enabled target category, read from an app setting. Toggle the category during an active gesture while the scene and drawn generation remain unchanged. Alignment and spacing keep using the old candidates, so a switched-off category still attracts the drag.
- evidence: read
- severity: medium
- fix: packages/guides/src/sources/targets.ts
- size: function
- cause: cache omits the predicate's current decisions
- confidence: sure

## Moving a guide shifts it by the pointer's grab offset
- where: packages/guides/src/rulers/actions.ts:123 (createRulersGuideAction)
- scenario: At 1× zoom with snapping off, grab a vertical guide at x=100 from x=103, within its 4 px hit tolerance. Drag 20 px to x=123. The guide jumps to the pointer and is committed at x=123 instead of moving by 20 px to x=120.
- evidence: read
- severity: medium
- fix: packages/guides/src/rulers/actions.ts
- size: function
- cause: absolute pointer position used for existing guides
- confidence: sure

## Releasing outside the canvas can delete a guide as if dropped on a ruler
- where: packages/guides/src/rulers/actions.ts:122 (createRulersGuideAction)
- scenario: On a 600×400 canvas, drag a placed guide to screen (650, 10) and release. The top ruler ends at x=600, but rulerPartAt returns top for any nonnegative x in that y strip. A captured drag commits a remove op even though the release missed both rulers.
- evidence: read
- severity: medium
- fix: packages/guides/src/rulers/hit.ts, packages/guides/src/rulers/actions.ts
- size: function
- cause: ruler strip classification ignores its far end
- confidence: sure

## A guide returns to its original position during its removal preview
- where: packages/guides/src/rulers/createRulers.ts:146 (settled)
- scenario: Drag a placed guide over a ruler. The action sets the draft to null to preview removal, and settled then returns the original guide, so it flashes back at its old position until release. The actively moved guide should stay suppressed while the drag previews an empty destination.
- evidence: read
- severity: low
- fix: packages/guides/src/rulers/actions.ts, packages/guides/src/rulers/layout.ts, packages/guides/src/rulers/createRulers.ts
- size: design
- cause: moving identity stored only in the optional destination
- confidence: sure

## Excluded nodes can redirect alignment and spacing to the wrong container
- where: packages/guides/src/sources/targets.ts:16 (targetIds)
- scenario: Start a move of a child in group A with ids set to that child and an explicit exclude list containing that child and an unrelated child in group B. SnapBegin supports overriding exclusions. The source treats group B's excluded child as an additional subject, so it snaps to group B's remaining children. Additional exclusions should only remove targets and leave the moving child's sibling scope intact.
- evidence: read
- severity: medium
- fix: packages/guides/src/sources/targets.ts
- size: function
- cause: exclusion list used as subject list
- confidence: sure

## Moving a group exposes stationary targets inside its moving subtree
- where: packages/guides/src/sources/targets.ts:18 (targetIds)
- scenario: Move a group G containing subgroup H, which contains a leaf. The snap session expands exclude to G, H and the leaf. Passing this expanded list to siblingIds makes it inspect G's and H's children as additional sibling scopes. With the entire subtree still present all those children are excluded, but a child inserted into G mid-drag is then offered as a stationary target even though it moves with G. Use the real subject and derive its moving subtree from the current scene.
- evidence: read
- severity: low
- fix: packages/guides/src/sources/targets.ts
- size: function
- cause: press-time descendant list used for sibling discovery
- confidence: likely

## Unlimited reach disables equal-spacing candidates
- where: packages/guides/src/sources/spacing.ts:80 (spacingSnapSource)
- scenario: Give spacingSnapSource reachPx: Infinity, the unlimited reach value used by gridSnapSource and covered by the core reach tests. Both half extents are infinite, and each translation rate has one zero component. Multiplying it by Infinity makes the hypot result NaN, so the ordinary comparisons in spacingOffers reject every placement.
- evidence: read
- severity: low
- fix: packages/guides/src/sources/spacing.ts
- size: line
- cause: inactive axis multiplied by infinite reach
- confidence: sure

## Fine custom ruler steps repeat labels that differ on the scale bar
- where: packages/guides/src/rulers/ticks.ts:84 (rulerTicks)
- scenario: On an inch-based drawing, supply lengths: [0.0005] and zoom so this step occupies 50 px. The scale bar preserves the four decimal places in the given length, but the ruler rounds every reading to three places. The 0.0005 and 0.001 marks can both read 0.001 even though they are separate labeled ticks.
- evidence: read
- severity: low
- fix: packages/guides/src/rulers/ticks.ts
- size: line
- cause: fixed label precision ignores custom step
- confidence: sure

## Framed grids apply the gesture plane's scale to already-local spacing
- where: packages/guides/src/sources/grid.ts:91 (gridSnapSource)
- scenario: Move a child in a container whose own grid is spaced 10 units apart and whose pose is on a parallax plane with scale 2. The grid layer draws 10 local units through the container's frame. Snap also uses that frame but first doubles local pitch, so the visible line at local x=10 offers no snap on that axis.
- evidence: read
- severity: medium
- fix: packages/guides/src/sources/grid.ts
- size: line
- cause: camera-to-plane scaling applied to container-local lengths
- confidence: sure

## Detaching one distance readout clears the marks another readout owns
- where: packages/guides/src/spacingHints/distanceReadout.ts:92 (createDistanceReadoutContribution)
- scenario: Install two named spacing presets with different readout modifiers, as the preset API allows. Hover while holding both and both actions can write to the same snapReadout store. Removing the first preset invokes its cleanup and empties the shared store even if the surviving preset wrote the visible marks last and still reports them through read().
- evidence: read
- severity: low
- fix: packages/guides/src/spacingHints/distanceReadout.ts
- size: design
- cause: store writes and teardown have no mark ownership
- confidence: likely

## Files read

packages/guides/src/index.ts
packages/guides/src/pbt.fixture.ts
packages/guides/src/rulers/actions.ts
packages/guides/src/rulers/createRulers.ts
packages/guides/src/rulers/hit.ts
packages/guides/src/rulers/index.ts
packages/guides/src/rulers/layout.ts
packages/guides/src/rulers/reading.ts
packages/guides/src/rulers/settings.ts
packages/guides/src/rulers/ticks.ts
packages/guides/src/sources/alignment.ts
packages/guides/src/sources/grid.ts
packages/guides/src/sources/guides.ts
packages/guides/src/sources/index.ts
packages/guides/src/sources/lines.ts
packages/guides/src/sources/spacing.ts
packages/guides/src/sources/targets.ts
packages/guides/src/sources/testing/session.ts
packages/guides/src/spacingHints/distance.ts
packages/guides/src/spacingHints/distanceReadout.ts
packages/guides/src/spacingHints/index.ts
packages/guides/src/spacingHints/preset.ts
packages/guides/src/strategies/onPlane.ts

<!-- done: 11 findings, files read: 23 -->
