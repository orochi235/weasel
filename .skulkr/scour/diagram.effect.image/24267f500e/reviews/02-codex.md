## The lab's Node gap control has no effect in the lanes look
- where: packages/diagram/src/effect/lab/EffectLab.stories.tsx:81 (Lab)
- scenario: Choose the lanes look and move Node gap from 32 to 96 → the layout stays the same because lanes reads rankGap and laneHeight, with no nodeGap option. The control should only appear in looks where it changes the layout.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: unconditional control for a look-specific option
- confidence: sure

## The lab carries a picked stage across sample changes
- where: packages/diagram/src/effect/lab/EffectLab.stories.tsx:30 (LabView)
- scenario: Pick Sunbeams in Skip and switch to Chain → the footer still displays picked: beams even though Chain has no such stage. Switching back also passes beams as the selection again. Changing samples should clear the previous sample's pick.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: selection state shared across sample identities
- confidence: sure

## The test card has a translucent seam between the bars and ramp
- where: packages/diagram/src/effect/image/testCard.ts:10 (testCard)
- scenario: Generate the 32-by-32 card used by the browser test → the bars end at y=22.4 and the ramp starts at y=22.4, so Canvas 2D composites two partially covered fills on the transparent boundary row. Away from the white ring this leaves an alpha dip in a card whose bars and ramp should cover the entire image. That seam can affect tests of masks and compositing.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: fractional boundary between separate opaque fills
- confidence: likely

## Grouping the ends of an acyclic chain reverses one of its wires in lanes
- where: packages/diagram/src/effect/laneColumns.ts:91 (place)
- scenario: Lay out Source → Blur → Out with a cluster containing Source and Out. Collapsing the cluster into one item creates dependencies in both directions between it and Blur. The source-order fallback places both clustered stages first, so Blur → Out runs backward even though the pipeline is acyclic. Allowing the cluster to span the intervening stage, or explicitly handling incompatible cluster placement, would avoid treating the signal flow as cyclic.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanes.ts
- size: design
- cause: cluster contraction creates an artificial dependency cycle
- confidence: sure

## Files read

packages/diagram/src/effect/image/stageTypes.ts
packages/diagram/src/effect/image/testCard.ts
packages/diagram/src/effect/image/valueKinds.ts
packages/diagram/src/effect/lab/EffectLab.stories.module.css
packages/diagram/src/effect/lab/EffectLab.stories.tsx
packages/diagram/src/effect/lab/samples.ts
packages/diagram/src/effect/laneColumns.ts
packages/diagram/src/effect/lanes.ts
<!-- done: 4 findings, files read: 8 -->
