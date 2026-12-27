## Rebuilding the chart resets a surviving stage's local selection
- where: packages/diagram/src/effect/EffectChart.tsx:136 (EffectChart)
- scenario: Mount a chart with selected omitted, click stage "blur", then change its title while keeping its ID. The new build changes the DiagramView key and mounts a fresh selection, so "blur" loses its highlight even though selected never changed and the stage still exists. The chart promises to retain the pick until selected changes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/EffectChart.tsx
- size: function
- cause: selection lifetime tied to layout lifetime
- confidence: sure

## A split on an ordinary stage passes validation but is ignored by the looks
- where: packages/diagram/src/effect/check.ts:19 (splitProblem)
- scenario: Give a stage the default kind, input "score", two outputs and split { input: "score", at: [0.5] }. The declaration passes splitProblem and checkPipeline, but the shipped looks select the branch glyph only for kind "decision". A caller gets an ordinary stage box and no diagnostic for the ignored split.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/types.ts
- size: design
- cause: decision-only field allowed on every stage kind
- confidence: sure

## Deleting a group can reassign surviving stages through ignored claims
- where: packages/diagram/src/effect/clusterEdit.ts:121 (removeClusters)
- scenario: Start with group A holding stage x and group B also naming x. The looks draw x in A by first claim. Call removeClusters(doc, ["A"]) to remove A while keeping x. The edit retains B's formerly ignored x entry, so x now appears inside B. The helper promises to leave members where they are drawn, and dissolveCluster settles claims before removing a group.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/clusterEdit.ts
- size: function
- cause: pruning raw membership before settling claims
- confidence: sure

## A rack chart's options can override the editor's reorder sequence
- where: packages/diagram/src/effect/EffectEditor.tsx:117 (EffectEditor)
- scenario: Reuse a typed RackOptions object such as { direction: "down", chain: ["a", "c", "b"] } in a rack editor whose wired chain is a → b → c. The variable is assignable to Omit<RackOptions, "chain"> through direction. The editor forwards chain to rack, which draws a, c, b, while stageMove interprets drop targets against a, b, c. Dragging c before a can commit c, a, b while the rack still displays a, c, b. The editor documents that its visible order follows the wiring.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorMapping.ts
- size: function
- cause: omitted option still forwarded at runtime
- confidence: sure

## A discarded duplicate can cause a reserved-ID error absent from diagnostics
- where: packages/diagram/src/effect/check.ts:36 (firstReserved)
- scenario: Define stage "blur" twice, with a port "~tap" only on the second declaration. checkPipeline reports duplicate-stage and skips checking that copy's ports. Rack and lanes throw on "~tap" before uniqueStages removes the duplicate. The looks and diagnostics should agree on whether IDs on discarded declarations can stop the drawing.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/check.ts
- size: function
- cause: reserved-ID checks traverse different declarations
- confidence: sure

## Switching editor looks drops an uncontrolled stage selection
- where: packages/diagram/src/effect/EffectEditor.tsx:195 (EffectEditor)
- scenario: Use the editor with onSelect and without either selection prop, pick an ordinary stage in nodeGraph, then switch to rack. The stage still exists in the new look. The look key remounts DiagramView with a fresh selection and useEditorPicks supplies no selection when both props are omitted. The highlight disappears while the host still has the last reported stage. The surviving pick should carry over or the host should hear it clear.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/editorPicks.ts
- size: function
- cause: remount discards the canvas-owned selection
- confidence: sure

## Files read

packages/diagram/src/effect/EffectChart.tsx
packages/diagram/src/effect/EffectEditor.tsx
packages/diagram/src/effect/chainEdit.ts
packages/diagram/src/effect/check.ts
packages/diagram/src/effect/clusterEdit.ts

<!-- done: 6 findings, files read: 5 -->
