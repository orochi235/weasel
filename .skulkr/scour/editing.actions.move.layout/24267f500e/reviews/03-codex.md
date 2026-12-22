## A targetless inner layout prevents an outer layout from taking the drop
- where: packages/editing/src/actions/move/layout/dropPass.ts:151 (runDropPass)
- scenario: Drag into a nested layout whose acceptsDrop is absent and whose getDropTargets returns no slots for this selection. The inner layout wins container ranking and placeAll returns null, so the valid outer layout never gets a chance to place the selection.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/layout/container.ts
- size: function
- cause: container ranking precedes target viability
- confidence: sure

## A layout exit can reparent directly into a page outside the page landing rules
- where: packages/editing/src/actions/move/layout/exits.ts:52 (resolveLayoutExits)
- scenario: Drag a child out of a layout in a paged scene. When the selection center is on a same-layer page without a layout, the plain-container walk can choose the page itself even for a member whose dragged box is entirely over a different page. That bypasses landingPage, which picks the page per member by overlap.
- evidence: read
- severity: medium
- size: line
- cause: generic destination scan includes page structures
- confidence: sure

## Source reflow previews omit container bounds changes from departure
- where: packages/editing/src/actions/move/layout/dropPass.ts:93 (sourceReflow)
- scenario: Drag a tile out of a grow-mode tile grid into another layout, leaving one fewer occupied row. The built-in tileGrid.depart returns both packed survivor poses and smaller bounds. The preview reads only poses, leaving the source background at its old size while the commit's layout pass shrinks it.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/layout/types.ts
- size: function
- cause: departure result reduced to child poses
- confidence: sure

## A same-parent release glide jumps when the drop changes the parent frame
- where: packages/editing/src/actions/move/layout/glide.ts:78 (landReleased)
- scenario: Reorder a child inside a layout whose commit or follow-up layout pass moves the container's origin, such as an anchored layout that changes its bounds. The child still has the same parent ID, so settling starts from its old local ghost pose interpreted in the new frame. The first animation frame jumps by the frame change instead of starting at the saved release world pose.
- evidence: read
- severity: medium
- size: function
- cause: parent identity used as a proxy for frame equality
- confidence: sure

## Catching a resizing mark mid-glide preserves only its translation
- where: packages/editing/src/actions/move/layout/glide.ts:22 (catchGliding)
- scenario: With reflow animation enabled, grab a child while its slot is changing its size. captureStartPoses uses the shown pose for the drag ghost, but the catch records only the x/y offset and translateOps applies only that offset to the authored pose. On a free translate commit the child returns to the target size, even though it was held and dragged at its intermediate size.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/capture.ts, packages/editing/src/actions/move/session.ts, packages/editing/src/actions/move/translate.ts
- size: design
- cause: intercepted pose change represented as a translation
- confidence: sure

## Files read

packages/editing/src/actions/move/layout/dropPass.ts
packages/editing/src/actions/move/layout/exits.ts
packages/editing/src/actions/move/layout/glide.ts
packages/editing/src/actions/move/layout/types.ts
packages/editing/src/actions/move/layout/view.ts
packages/editing/src/actions/move/refusal.ts
packages/editing/src/actions/move/selectPressedBody.ts
packages/editing/src/actions/move/session.ts
packages/editing/src/actions/move/sessionOf.ts
packages/editing/src/actions/move/translate.ts

<!-- done: 5 findings, files read: 10 -->
