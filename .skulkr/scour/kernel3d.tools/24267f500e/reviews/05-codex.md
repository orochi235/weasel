## Perspective reach culls box targets that are within the pixel tolerance
- where: packages/kernel3d/src/snap/session3d.ts:183 (candidatesOf)
- scenario: With a low camera looking across the ground, move a point probe near the projected base of a box farther away. Both points lie on the ground, and their projections can be only a few pixels apart even when their world separation is several times the tolerance converted at the probe's depth. The box source rejects the box by world distance before the resolver can test its eligible corner in screen pixels.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts, packages/kernel3d/src/snap/sources.ts
- size: design
- cause: fixed-depth world radius for a perspective screen query
- confidence: sure

## An uncastable axis drag returns snap marks that its store has cleared
- where: packages/kernel3d/src/snap/session3d.ts:65 (createSession3d)
- scenario: Snap an axis drag to a marked target, then orbit the camera until it looks down the drag axis and the next frame cannot cast. The session deliberately preserves the last landing, but clears the marks store and returns the old outcome with its marks and held flag. The same stale snap is reported even when the current frame suspends snapping.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/snap/session3d.ts
- size: line
- cause: cached outcome reused with stale snap metadata
- confidence: sure

## A finite ground grid can emit a nonfinite line
- where: packages/kernel3d/src/snap/sources.ts:182 (groundGridSource)
- scenario: Use a step of 1e308 and a ground probe at x = 1.1e308 with default up. The rounded index is the safe integer 1, but adding a step to the nearest line overflows, so the source emits a locus containing Infinity and NaN alongside the valid line at 1e308. Only representable lines should be offered.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/snap/sources.ts
- size: function
- cause: neighboring coordinate unchecked after arithmetic
- confidence: sure

## A constrained snap searches around the raw pointer instead of the constrained point
- where: packages/kernel3d/src/snap/session3d.ts:182 (candidatesOf)
- scenario: Hold an axis constraint while moving a ground pointer. On the ground, a raw displacement of (10, 2) locks to (10, 0). Put an eligible box corner at (10, 0) with a world reach of less than 2. The corner is exactly at the constrained probe, but the box source never offers it because collection sees the raw position. The resolver already measures reach from the projected position.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: source collection uses pre-constraint delta
- confidence: sure

## An orbit loses pitch overshoot when the camera dep returns snapshots
- where: packages/kernel3d/src/tools.ts:63 (cameraStepper)
- scenario: Supply a synchronous camera dep whose get returns a fresh snapshot of the current camera. Drag 100px past the orbit pitch limit and back 10px. Each snapshot is mistaken for an external camera write, so the drag rebases at the clamp and immediately moves off the limit. The cumulative drag is still 90px past the limit and should remain clamped.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/tools.ts, packages/kernel3d/src/cameraDep.ts
- size: function
- cause: replacement detected solely by object identity
- confidence: sure

## Descendant traversal can throw on a wide group
- where: packages/kernel3d/src/world.ts:107 (withDescendants)
- scenario: Move or snap with a selected group that has 200,000 direct child nodes, as can occur in an imported scene. Spreading the child array into push passes each child as a separate argument and exceeds the engine's argument limit, aborting the gesture with a RangeError. Descendant traversal should handle the children as data regardless of the array length.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/world.ts
- size: line
- cause: unbounded argument spread
- confidence: sure

## Files read

packages/kernel3d/src/snap/session3d.ts
packages/kernel3d/src/snap/sources.ts
packages/kernel3d/src/testScene.ts
packages/kernel3d/src/toolSets.ts
packages/kernel3d/src/tools.ts
packages/kernel3d/src/world.ts

<!-- done: 6 findings, files read: 6 -->
