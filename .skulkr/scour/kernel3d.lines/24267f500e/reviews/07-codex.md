## A tight bend can leave the arrowhead base protruding off the path
- where: packages/kernel3d/src/lines/pass.glsl.ts:115 (headVertex)
- scenario: Project an incoming horizontal shaft ending at (0, 0) and a 6 px outgoing leg ending at (0, 6), with a 10 px head. The base point on the shaft is (-4, 0), but the triangle's base is centered at about (-5.55, -2.32). This places the wide end of the triangle off the incoming shaft, with its center at the depth sampled at a different point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: head base uses arc length as chord length
- confidence: sure

## A depth-only segment breaks the join between visible segments
- where: packages/kernel3d/src/lines/pass.glsl.ts:157 (shaftVertex)
- scenario: Draw a headless line with screen points (20, 40), (40, 40), (40, 40), (40, 60), where the middle two world points lie at different depths on the same camera ray. The horizontal and vertical quads each keep a square end because the immediate neighboring segment has zero projected length. Both bevels are culled for the same reason, leaving an unpainted outside quadrant where the projected right-angle join should be.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pack.ts, packages/kernel3d/src/lines/screen.ts
- size: design
- cause: joins consult only the immediate world-space neighbor
- confidence: sure

## The screen distance at the tip can be nonzero
- where: packages/kernel3d/src/lines/screen.ts:54 (writeRunScreenLengths)
- scenario: A one-segment arrow whose projection is 10.1 px accumulates 10.1 in total but adds the float32-rounded 10.100000381469727 to along. Its final segment end is written as about -0.00000038 px where the documented output is exactly zero. The two sums can also drift across a long tessellated run.
- evidence: read
- severity: low
- fix:
- size: function
- cause: total and prefix sum use different segment precision
- confidence: sure

## A tip beyond the far plane still cuts and narrows the visible shaft
- where: packages/kernel3d/src/lines/pass.glsl.ts:80 (layoutOf)
- scenario: Orbit past a line so its tip falls well beyond the far plane while its start remains in the frustum. The shader still sizes a head against the off-frustum tip and narrows the entire shaft if the head is capped. If the far-plane crossing falls in the final cutPx pixels, the head can even replace visible shaft pixels at the far plane. The clipped line should keep its shaft up to the plane with no head for the invisible tip, as it does at the near plane.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tip visibility tests only the near clip plane
- confidence: sure

## Collapsed boxes grow with distance from the world origin
- where: packages/kernel3d/src/pickIndex.ts:163 (reachOf)
- scenario: Place a one-meter group at a world coordinate of 6,400,000 m and draw it collapsed. Its emitted box is over 1.2 cm wider because reachOf exposes broad-phase padding as geometry. Move the camera and group together toward the origin and the projected size changes despite identical relative geometry. The padded box also controls the collapse threshold.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lod.ts
- size: design
- cause: conservative reach bounds reused as exact render bounds
- confidence: sure

## A valid LOD state can make collapsed groups unpickable
- where: packages/kernel3d/src/pickIndex.ts:172 (asDrawn)
- scenario: Supply World3d.lod with a LodState adapter forwarding the required methods to createLodState and omitting optional skipping. Draw a collapsed group through drawnNodes3d. Picking excludes the group and its children via skips, but never adds the group's stand-in to folded, so clicking or sweeping over it returns no hit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: optional enumeration treated as an empty record
- confidence: sure

## Path motion discards the supplied descriptor's scale and rotation interpolation
- where: packages/kernel3d/src/pathMotion3.ts:84 (pathMotion3)
- scenario: Wrap a PoseDescriptor<Pose3> whose lerp interpolates positive scales geometrically, then animate scale 1 to 9 along a path. Halfway the scale is 5 instead of the descriptor's 3, which also changes the anchor offset when an anchor is supplied. The documented descriptor should drive the pose channels the path does not replace.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: built-in interpolation replaces descriptor lerp wholesale
- confidence: sure

## Files read

packages/kernel3d/src/lines/pack.ts
packages/kernel3d/src/lines/pass.glsl.ts
packages/kernel3d/src/lines/pass.ts
packages/kernel3d/src/lines/screen.ts
packages/kernel3d/src/lines/testing/drawLines.ts
packages/kernel3d/src/lod.ts
packages/kernel3d/src/logDepth.ts
packages/kernel3d/src/overlays.ts
packages/kernel3d/src/pathMotion3.ts
packages/kernel3d/src/pbt.fixture.ts
packages/kernel3d/src/pickIndex.ts
<!-- done: 7 findings, files read: 11 -->
