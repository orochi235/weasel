## Lane and rack charts throw before reporting reserved IDs
- where: packages/diagram/src/effect/EffectChart.tsx:100 (EffectChart)
- scenario: Open an imported pipeline with a stage named `~source` in the lanes look and pass `onProblems` to show validation errors. The validator finds the reserved ID, but the look throws during render before the callback effect runs. The caller should receive the diagnostic even when the chosen look cannot draw the pipeline.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: diagnostics depend on successful scene construction
- confidence: sure

## Adding a stage can give it the ID just assigned to an existing wire
- where: packages/diagram/src/effect/EffectEditor.tsx:148 (EffectEditor.addStage)
- scenario: With an ID-less wire and no existing `w1` ID, add a custom stage type whose key is `w1`. The editor chooses `w1` for the stage, then normalizes the existing wire to `w1` too. The emitted document should have distinct scene IDs.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: stage ID chosen before wire normalization
- confidence: sure

## Moving the tail to the front can reject a compatible port pair
- where: packages/diagram/src/effect/chainEdit.ts:91 (moveRunInChain)
- scenario: Start with A feeding B over a data wire. A's free input is audio, and B has meter then audio outputs. Move B before A. Neither B's outgoing nor A's incoming port is fixed by the original chain. The code chooses B's meter port first and rejects the move when it finds no meter input on A, although B's audio output can feed A and produce the requested chain.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: choosing a fallback port before checking compatible pairs
- confidence: sure

## Moving a stale stage selection creates an invalid group member
- where: packages/diagram/src/effect/clusterEdit.ts:142 (moveToCluster)
- scenario: A caller keeps a selection of A and B, deletes B, then moves the selection into existing group G. The function appends both IDs and leaves a missing-member diagnostic for B. The move should use the surviving stage A.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: move accepts member IDs without checking that they still exist
- confidence: sure

## Removing a group by a stage ID can delete the stage's parent group
- where: packages/diagram/src/effect/clusterEdit.ts:113 (removeClusters)
- scenario: Pass a selected stage A to a remove-groups command when A is the sole member of G. A remains in the pipeline, but G and its box disappear because the pruning pass interprets A as a removed member. The group-only operation should leave G and its membership intact.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: requested removal IDs are not filtered to cluster IDs
- confidence: sure

## Validation misses collisions between explicit and generated wire IDs
- where: packages/diagram/src/effect/check.ts:94 (checkPipeline)
- scenario: A caller saves the diagram-generated ID for an existing A.out to B.in wire as its explicit ID, then rewires that wire to C.in while retaining its ID. A later connection from A.out to B.in is supplied without an ID. Validation reports no ID collision, but the default drawing generates the original ID for the new connection and diagramScene throws because the two edges have different endpoints. Validation should detect the collision, or drawing should allocate a distinct fallback ID.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/draw.ts, packages/diagram/src/edgeId.ts
- size: function
- cause: validation considers explicit IDs only
- confidence: sure

## Files read

packages/diagram/src/effect/EffectChart.tsx
packages/diagram/src/effect/EffectEditor.tsx
packages/diagram/src/effect/chainEdit.ts
packages/diagram/src/effect/check.ts
packages/diagram/src/effect/clusterEdit.ts

<!-- done: 6 findings, files read: 5 -->
