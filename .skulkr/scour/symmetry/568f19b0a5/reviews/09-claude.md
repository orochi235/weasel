# Findings: symmetry

## Holding the snap "hold" modifier during a handle drag turns the axis to the press point, not the stored angle
- where: packages/symmetry/src/handleDrag.ts:78 (createSymmetryHandleAction start)
- scenario: The rotate session is opened with `theta0: Math.atan2(from - c)`, which is the angle of the pressed point. A press can land anywhere within `hitRadiusPx` (9 px by default) of the knob. With the knob 64 px out, that point can be up to about 8° off `spec.angle`. Core's angle snap (`collectAngles` in core/src/domains/snap/angle2d.ts:56-58) holds the result at `theta0` while the hold modifier is down. So pressing the angle knob slightly off-center and holding moves the mirror axis to the press direction on the first frame, when it should stay at `spec.angle`. `unmoved()` already handles the same off-handle press for the zero-motion frame. The step and row handles have the same problem: for those, `theta0` should be `spec.angle` (plus π when spacing is negative) or `angle + rowAngle`.
- evidence: read
- severity: low
- fix: packages/symmetry/src/handleDrag.ts
- size: line
- cause: theta0 taken from the press, not the handle's value
- confidence: likely

## A wallpaper with a fine lattice sorts hundreds of thousands of points on every frame
- where: packages/symmetry/src/wallpaper.ts:96 (latticePoints)
- scenario: Dragging a wallpaper's step and row handles toward the center can set `spacing` and `rowSpacing` as low as 1, because `symmetryHandleChange` floors the length at 1. With the default 720×480 extent, `latticePoints` then visits and collects about 347k points. It sorts all of them with a comparator that calls `Math.hypot` twice per comparison (about 12M calls), only to keep 4097. Nothing caches this. It runs on every `copiesFromPose` call (every render pass, `copiesWithin`, visibility) and again in the guide's `draw` through `wallpaperLattice`. Each frame of the drag stalls for a long time. It should cost no more than picking the nearest `limit` points.
- evidence: read
- severity: low
- fix: packages/symmetry/src/wallpaper.ts
- size: function
- cause: full sort with a recomputed hypot comparator over the uncapped point set
- confidence: likely

## Files read
packages/symmetry/src/bake.ts
packages/symmetry/src/controller.ts
packages/symmetry/src/frames.ts
packages/symmetry/src/group.ts
packages/symmetry/src/guide.ts
packages/symmetry/src/handleDrag.ts
packages/symmetry/src/index.ts
packages/symmetry/src/kinds.ts
packages/symmetry/src/pbt.fixture.ts
packages/symmetry/src/settings.ts
packages/symmetry/src/wallpaper.ts

<!-- done: 2 findings, files read: 11 -->
