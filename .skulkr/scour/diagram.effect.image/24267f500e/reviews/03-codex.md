## Switching pipelines can leave a nonexistent stage selected
- where: packages/diagram/src/effect/lab/EffectLab.stories.tsx:58 (LabView)
- scenario: Pick Blur in the default skip sample, then switch to branch. The lab keeps supplying blur as the controlled selection and displays “picked: blur” even though branch has no such stage. The status and controlled selection should clear.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/lab/EffectLab.stories.tsx
- size: function
- cause: selection state survives sample replacement
- confidence: sure

## The compact look exposes a Show params control that has no effect
- where: packages/diagram/src/effect/lab/EffectLab.stories.tsx:80 (Lab)
- scenario: Open chain in compact and toggle Show params. Tone's gamma stays hidden because compact always builds its boxes with showParams false. The story should hide the unsupported control as it does for look-specific rack controls.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/lab/EffectLab.stories.tsx
- size: line
- cause: control visibility ignores look support
- confidence: sure

## The lanes look exposes a Node gap control that has no effect
- where: packages/diagram/src/effect/lab/EffectLab.stories.tsx:81 (Lab)
- scenario: Open sideInputs in lanes and drag Node gap across its range. Stage spacing stays the same because lanes only reads rankGap and sizes vertical room from lane heights and stage contents. The unsupported control should be hidden.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/lab/EffectLab.stories.tsx
- size: line
- cause: control visibility ignores look support
- confidence: sure

## Grouping two stages can reverse a wire in an acyclic pipeline
- where: packages/diagram/src/effect/laneColumns.ts:91 (place)
- scenario: Lay out Source → Blur → Composite with Source and Composite in one cluster and Blur outside it. The cluster waits for Blur because Composite reads Blur, while Blur waits for the cluster because it reads Source. If Source comes first in stage order, the fallback places the cluster first and Composite ends up left of Blur. The plain chain lays out left to right. This grouping cannot satisfy both exclusive contiguous columns and forward flow, so the layout needs an explicit policy for that conflict instead of treating the pipeline as a loop.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/laneColumns.ts
- size: design
- cause: contracting clusters can introduce a cycle into an acyclic stage graph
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
