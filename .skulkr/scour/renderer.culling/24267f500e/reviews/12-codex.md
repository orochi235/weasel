## The culler uses horizontal device scale for vertical effect reach
- where: packages/renderer/src/cullDrawCommands.ts:67 (cullOne)
- scenario: A partial ID read on a fractional-size canvas passes the horizontal buffer-to-CSS scale from idRender.ts. If the buffer rounds height down and width up, an effect with a sufficiently wide reach can paint into the read rectangle vertically even though its bound, divided by the horizontal scale on both axes, misses the rectangle and its one-pixel margin. The group is dropped before drawing its IDs.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts
- size: function
- cause: scalar device scale on an anisotropic surface
- confidence: sure

## Empty effect and retained groups survive the cull
- where: packages/renderer/src/cullDrawCommands.ts:122 (boxMisses)
- scenario: A retained group with no children or a known-reach effect group whose finite child bounds are completely outside its group clip produces the EMPTY box from paintedBounds.ts. Its opposite infinite edges sum to NaN, so the culler keeps the group and hands it to the renderer even though its bound is known empty.
- evidence: read
- severity: low
- size: line
- cause: the unknown-bound guard also matches the empty sentinel
- confidence: sure

## Wrapping pending text changes whether the culler keeps it
- where: packages/renderer/src/cullDrawCommands.ts:66 (cullOne)
- scenario: Put text just outside the cull rectangle while its requested face is loading and the fallback glyphs fit outside the rectangle. A standalone text command stays because settledTextBox returns null. Put the same text in a retained group or an effect group with a finite reach and commandBox measures the fallback directly, allowing the whole group to be dropped. A text-layer command at line 83 also takes its fallback bound directly. These paths bypass the documented rule to keep text while its face is loading.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/textBounds.ts
- size: function
- cause: aggregate bounds bypass the font readiness check
- confidence: sure

## Failed context restoration leaves the renderer with mixed resource generations
- where: packages/renderer/src/contextResources.ts:159 (restore)
- scenario: After WebGL restores a lost context, a buffer allocation in uploadQuadGeometry throws after the batch program and caches have already been replaced. The restoration listener has cleared its lost flag. The next render can therefore use the new program with the previous generation's draw batch, quad, and white texture, whose handles died with the old context. The renderer should stay unavailable until it has a coherent generation.
- evidence: read
- severity: low
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/contextLoss.ts
- size: design
- cause: restoration publishes resources and clears loss state before rebuilding succeeds
- confidence: sure

## Files read

packages/renderer/src/contextResources.ts
packages/renderer/src/cullDrawCommands.ts
packages/renderer/src/cullTree.fixture.ts
packages/renderer/src/deviceScale.ts
packages/renderer/src/draw.ts
packages/renderer/src/drawBatch.ts
packages/renderer/src/drawStream.ts
packages/renderer/src/dropShadow.ts

<!-- done: 4 findings, files read: 8 -->
