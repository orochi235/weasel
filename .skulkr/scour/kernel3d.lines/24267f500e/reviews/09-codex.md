## Screen-length accumulation can leave a nonzero distance at the tip
- where: packages/kernel3d/src/lines/screen.ts:56 (writeRunScreenLengths)
- scenario: Draw a headed polyline with many diagonal segments. The total sums the double-precision projected lengths while the second walk sums float32-rounded lengths. The last segment can end with a nonzero distance from the tip, and a head base near a segment boundary can be laid out against a different length than the segment measured.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mismatched precision between the two sums
- confidence: sure

## A segment pointed into the camera breaks the join between its neighbors
- where: packages/kernel3d/src/lines/pass.glsl.ts:157 (shaftVertex)
- scenario: View a headless polyline with an incoming horizontal segment, a segment running along the eye ray through the center of the pane, and an outgoing vertical segment. The middle segment projects to a point and has no area, both neighboring ends fall back to butt ends, and joinVertex rejects both bevels. The outside quadrant of the projected right-angle joint is missing.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pack.ts, packages/kernel3d/src/lines/screen.ts
- size: design
- cause: adjacency stops at a zero-length screen segment
- confidence: sure

## A near-plane excursion can make the arrowhead bridge disconnected visible pieces
- where: packages/kernel3d/src/lines/pass.glsl.ts:103 (headVertex)
- scenario: Draw a long polyline that enters the near plane and returns in a different part of the pane, with only 4 pixels of visible line on the tip side. With the default 16-pixel head, the base is found on the earlier visible piece and the head is aimed across the clipped gap. The shaft on the tip side is removed entirely, and the head uses a base depth and direction from an unrelated visible piece instead of following the visible tip segment.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/screen.ts
- size: design
- cause: length accumulation joins separate visible intervals
- confidence: sure

## The line pass can leave host stencil settings overwritten
- where: packages/kernel3d/src/lines/pass.ts:184 (createLinePass.draw)
- scenario: With stencil testing disabled but a host stencil mask and operation configured, draw a translucent line followed by an opaque one into a stencil framebuffer. The span helper disables stencil before the opaque draw and clears its restoration flag. The host then re-enables stencil and gets the line pass's scratch mask and zero operation instead of its original settings.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/cover.ts
- size: function
- cause: active stencil testing and dirty stencil state share a flag
- confidence: sure

## The pixel reader can return a pixel from the wrong row
- where: packages/kernel3d/src/lines/testing/drawLines.ts:81 (pixelAt)
- scenario: Take a screen sample just beyond the right edge, at x = W and y = 20. The linear index wraps into the next row and returns that row's first pixel, so a browser assertion can pass using an unrelated pixel.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing bounds check before flattening coordinates
- confidence: sure

## Packed line documentation advertises a segment count absent from the buffer
- where: packages/kernel3d/src/lines/pack.ts:160 (packLines)
- scenario: Read float 18 according to the published packed layout to recover a segment's vertex count. A first segment can carry flags totaling 7 regardless of whether it has 6, 9, or 12 vertices, and subsequent vertices carry zero. A reader using the documented count steps to the wrong vertex.
- evidence: read
- severity: low
- fix:
- size: line
- cause: layout documentation retained a removed field
- confidence: sure

## Direct rectangle queries can project a different camera from the same world's screen boxes
- where: packages/kernel3d/src/pickIndex.ts:249 (inScreenRect)
- scenario: In a Z-up world, call screenBoxOf with the viewport returned by world.viewport(), then pass that same viewport and a tight rectangle around the returned box to worldPickIndex(world).inScreenRect. The first call applies the world's up axis, while the second uses the raw viewport for both candidate and exact projection. For an off-axis node at a nonzero orbit angle, the query can miss the box just returned by screenBoxOf.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing world-relative viewport normalization
- confidence: sure

## A tip beyond the far plane still takes length from the visible shaft
- where: packages/kernel3d/src/lines/pass.glsl.ts:80 (layoutOf)
- scenario: Draw a 4-pixel arrow under a camera with a finite far plane and put its tip just outside it, with several pixels of the final 16 on the visible side. The shader enables the head and cuts the shaft under it. Hardware then clips the tip, leaving a truncated triangle where a full-width shaft should meet the clip plane, unlike a tip beyond the near plane.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/screen.ts
- size: function
- cause: layout visibility checks only the near plane
- confidence: sure

## Folded groups become unpickable with a LodState that omits its optional iterator
- where: packages/kernel3d/src/pickIndex.ts:172 (asDrawn)
- scenario: Supply a LodState that implements the required methods by forwarding to createLodState and omits the optional skipping iterator. Draw a small group at its box rung with drawnNodes3d. Ray and rectangle queries suppress the children and suppress the group's own candidate using skips, yet never add the group's visible stand-in to the candidates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: folded candidate enumeration relies on an optional method
- confidence: sure

## The browser drawing helper drops the camera's log-depth mode
- where: packages/kernel3d/src/lines/testing/drawLines.ts:52 (drawLines)
- scenario: Pass a camera created with depth set to log and clear depth to the log-depth value of an occluder. The helper submits the camera's projection without the LinePass logDepth option, so its line uses standard depth and can disappear even when it lies in front of the occluder. depthOf likewise always returns standard depth for this camera.
- evidence: read
- severity: low
- fix:
- size: function
- cause: helper forwards projection without depth encoding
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

<!-- done: 10 findings, files read: 11 -->
