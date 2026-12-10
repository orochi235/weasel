## Perspective culling drops targets within the advertised screen reach
- where: packages/kernel3d/src/snap/session3d.ts:206 (worldPerPx)
- scenario: Insert on the ground with a low camera pitch and place the pointer a few pixels up or down from a target corner on the ground. The world displacement along the foreshortened ground can exceed the radius computed from the camera-facing plane at the probe depth. The box source discards the corner before the resolver can accept its in-range screen displacement.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: camera-facing pixel scale used as a world-distance bound
- confidence: sure

## Axis-constrained moves search around the unconstrained pointer displacement
- where: packages/kernel3d/src/snap/session3d.ts:91 (createSession3d)
- scenario: Hold the axis modifier and drag a box mostly right with a smaller upward component that would shift its projected corner more than the snap reach. A target directly on the chosen horizontal motion line can coincide with the constrained corner, but collection searches around the unprojected displacement and drops that target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: candidate collection precedes projection onto the input constraint
- confidence: sure

## A failed axis-move cast returns stale snap marks after clearing them
- where: packages/kernel3d/src/snap/session3d.ts:65 (createSession3d)
- scenario: Snap an axis move to a target and then orbit the camera to face down the move axis, so the next sample has no cast plane. The session preserves the last landing as intended and clears the live marks, but the returned outcome still reports the old marks and held state. This also happens if that next sample suspends snapping.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reuse of the complete previous outcome on cast failure
- confidence: sure

## A delayed camera write can make an orbit jump backward
- where: packages/kernel3d/src/tools.ts:63 (cameraStepper)
- scenario: A host publishes camera state asynchronously. Send cumulative drag samples at 10 and 20 px before get() reflects either write, then let the 10 px camera become visible before the 30 px sample. The stepper reads the 10 px camera as an external replacement and applies only the 10 px increment since the last sample. It writes the 20 px camera instead of the 30 px camera.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the latest write is recognized as belonging to the gesture
- confidence: sure

## A finite grid pitch can emit a non-finite snap locus
- where: packages/kernel3d/src/snap/sources.ts:182 (groundGridSource)
- scenario: Collect at ground position (1e308, 0, 0) with a pitch of 1e308. The x index is the safe integer 1, but the next line overflows to Infinity and multiplying its coordinate by the zero components of the basis produces NaN. The source should omit the unrepresentable line.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked arithmetic on the neighboring line
- confidence: sure

## The same grid line has different coordinates depending on the approach
- where: packages/kernel3d/src/snap/sources.ts:182 (groundGridSource)
- scenario: For a pitch of 0.1, a probe at x=0.26 receives x=0.20000000000000004 as the lower line, while a probe at x=0.21 receives x=0.2 as the nearest line. When another target forces the lower line to be used, the exact landing can store a different coordinate for the same grid line. Each line should use its own integer index times the pitch.
- evidence: read
- severity: low
- fix:
- size: line
- cause: neighboring line computed by adding to an already rounded product
- confidence: sure

## Dolly subtracts the pane offset a second time on split views
- where: packages/kernel3d/src/tools.ts:176 (cameraDollyAction)
- scenario: In a pane that starts 400 CSS pixels into the canvas, supply that offset through the documented camera dep origin and scroll 100 pixels into the pane. The dispatcher already supplies clientX=100 in view-local coordinates, but the dolly uses -300 as its anchor. The same double subtraction affects Safari trackpad pinch. The world point directly under the input should stay anchored.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/cameraDep.ts, packages/kernel3d/src/createCameraDep.ts
- size: function
- cause: dispatcher-local coordinates interpreted as canvas coordinates
- confidence: sure

## Expanding a very wide group can throw during snapping
- where: packages/kernel3d/src/world.ts:107 (withDescendants)
- scenario: In an imported scene with 200,000 immediate children under one group, begin a snap-enabled move of that group. Spreading the entire child list into one push exceeds JavaScript engines' function argument limits and can throw RangeError before any descendants are processed. Traversal should accept the full child list.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded child list passed as positional arguments
- confidence: sure

## Files read

packages/kernel3d/src/snap/session3d.ts
packages/kernel3d/src/snap/sources.ts
packages/kernel3d/src/testScene.ts
packages/kernel3d/src/toolSets.ts
packages/kernel3d/src/tools.ts
packages/kernel3d/src/world.ts

<!-- done: 8 findings, files read: 6 -->
