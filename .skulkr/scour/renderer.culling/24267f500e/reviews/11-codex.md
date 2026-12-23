## Effects culling converts vertical reach with the horizontal device scale
- where: packages/renderer/src/cullDrawCommands.ts:67 (cullOne)
- scenario: A 200 × 20.49 CSS-pixel canvas at DPR 1 can have a 200 × 20 device-pixel buffer. A 100-device-pixel blur then reaches 102.45 CSS pixels vertically. If its child ends 101.5 CSS pixels above an ID sampling row, the ID renderer passes scaleX alone and the group is culled even with the one-pixel slack. drawGroupWithEffects uses both effective scales, so the blurred source can affect the backdrop in that row.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts
- size: function
- cause: scalar scale at the culling boundary
- confidence: sure

## The culling oracle treats a rotated clip's bounding box as painted coverage
- where: packages/renderer/src/cullTree.fixture.ts:163 (paintsInside)
- scenario: Rotate a square clip by 45 degrees and place a small filled child and the view in a corner of the square's screen AABB outside the resulting diamond. The oracle claims the group must stay even though the clip removes every pixel in the view. A culler that correctly tests the transformed clip polygon would fail this property.
- evidence: read
- severity: low
- size: function
- cause: clip AABB used as an inner coverage test
- confidence: sure

## A failed context rebuild leaves resources from two generations available to draw
- where: packages/renderer/src/contextResources.ts:159 (restore)
- scenario: WebGL restores and the renderer rebuilds its programs and caches, then index buffer allocation for the shared quad fails. The error leaves the previous quad, draw batch and white texture installed alongside the new resources. The restored device can accept a later render, which then uses handles from the lost context. Restore should either install a complete generation or keep drawing disabled and release the partial generation.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: design
- cause: incremental publication of a failed rebuild
- confidence: sure

## Empty painted bounds survive culling
- where: packages/renderer/src/cullDrawCommands.ts:122 (boxMisses)
- scenario: An effects group's child bounds sit entirely outside its rectangular clip, even after adding the effect reach. commandBox returns the explicit empty box, whose opposed infinities sum to NaN. boxMisses treats it as unknown and keeps the group, so the renderer can allocate a surface and run the effect for pixels wholly discarded by the clip.
- evidence: read
- severity: low
- size: line
- cause: empty sentinel conflated with unknown bounds
- confidence: sure

## Fading a blurred shadow changes the density of its interior
- where: packages/renderer/src/dropShadow.ts:86 (dropShadowCommand)
- scenario: Put an opaque-color shadow with seven surviving blur layers under a group with alpha 0.5, as when fading an overlay. The shadow command inherits the fade on every translucent layer. The center composites to about 0.79 opacity instead of 0.5, while a hard shadow under the same fade reaches 0.5. The command needs to build the falloff using the effective alpha or apply the fade to the completed shadow.
- evidence: read
- severity: low
- size: function
- cause: inherited opacity applied before overlapping layers composite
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

<!-- done: 5 findings, files read: 8 -->
