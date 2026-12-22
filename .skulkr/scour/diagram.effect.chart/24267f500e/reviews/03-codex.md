## Moving a cluster member to its current parent changes the member order
- where: packages/diagram/src/effect/clusterEdit.ts:145 (moveToCluster)
- scenario: Group G holds [a, b, c]. Move a to G, as a nodeGraph drag reporting G as the destination can do. The edit strips a and appends it, yielding [b, c, a] even though its membership has not changed. The order is observable through clusterMembers.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/clusterEdit.ts
- size: function
- cause: unconditional remove and append for existing members
- confidence: sure

## Moving a stale selection into a cluster creates a missing member
- where: packages/diagram/src/effect/clusterEdit.ts:142 (moveToCluster)
- scenario: Save a selected stage ID, delete the stage, then use the saved selection in a move to a surviving cluster. The edit writes the deleted ID into the cluster and checkPipeline reports missing-member. Moving the surviving selection should leave the deleted ID out, as clusterStages already does.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/clusterEdit.ts
- size: line
- cause: source IDs are never checked against the current pipeline
- confidence: sure

## Grouping siblings in a repaired drawing can leave an earlier group claiming them
- where: packages/diagram/src/effect/clusterEdit.ts:90 (clusterStages)
- scenario: In an imported pipeline G names a and b, and H also names a. The drawing shows both stages in G. Group a and b there. The shared-parent branch edits only G and adds the new cluster at the end. H now claims a before the new cluster is read, so the new group shows only b.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/clusterEdit.ts
- size: function
- cause: selected IDs removed only from the displayed parent
- confidence: sure

## Dissolving a displayed root in a cyclic document recreates a reference to the deleted group
- where: packages/diagram/src/effect/clusterEdit.ts:105 (dissolveCluster)
- scenario: An imported A holds [B, a] and B holds [A, b]. The drawing accepts A as B's parent and ignores B's back-reference. Dissolve the displayed root A. The edit expands B's ignored A reference into [B, a], leaving B holding itself and taking a, which should go to top level.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/clusterEdit.ts
- size: function
- cause: dissolve follows raw membership instead of drawn ownership
- confidence: sure

## A missing member can be mistaken for a drawn stage
- where: packages/diagram/src/effect/clusterEdit.ts:157 (clusterContents)
- scenario: A loaded group contains a surviving stage and the ID of a stage deleted by an external edit. The drawing ignores the missing ID, but clusterContents returns it in stages. The delete handler then treats it as a drawn descendant, and moveCluster will translate any stale placement under that ID.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/clusterEdit.ts
- size: function
- cause: claimsOf treats every non-group ID as a stage
- confidence: sure

## Moving a multi-output tail to the front can reject a compatible connection
- where: packages/diagram/src/effect/chainEdit.ts:91 (moveRunInChain)
- scenario: A feeds B and B feeds C over audio. A has one audio input and C's outputs are MIDI then audio. Move C to gap 0. Since A had no main-line predecessor, bKnown has no type. The code chooses C's MIDI output first and then cannot find a matching input on A. C's audio output would make C → A → B.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/chainEdit.ts
- size: function
- cause: greedy port choice before examining the neighboring stage
- confidence: sure

## The checker accepts a wire that connects a stage to itself
- where: packages/diagram/src/effect/check.ts:114 (checkPipeline)
- scenario: Import or construct a stage with a same-type input and output named in and out, and connect its out to its own in. The checker reports nothing for that wire, even though EffectWire describes connections between stages and canWire rejects that exact pair.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/check.ts
- size: line
- cause: endpoint validation omits the distinct-stage rule
- confidence: sure

## The checker misses wire IDs that collide after implicit ID generation
- where: packages/diagram/src/effect/check.ts:93 (checkPipeline)
- scenario: Give one wire no ID and connect a.out to b.in with no label. Give a second wire with different endpoints the explicit ID edge:a.out->b.in, for example by copying a drawn edge ID during import. checkPipeline reports neither wire, and nodeGraph forwards both to diagramScene, which throws because the effective ID names different edges.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/check.ts, packages/diagram/src/effect/draw.ts
- size: function
- cause: collision detection uses only explicitly supplied IDs
- confidence: sure

## Chart drops the page layer supplied by a custom look
- where: packages/diagram/src/effect/EffectChart.tsx:105 (EffectChart)
- scenario: A custom look returns DiagramData with two pages and nodes on those pages. The chart builds specs using that page layout but discards the page data before calling DiagramView. The page backgrounds are absent and fit uses the content bounds without the page bounds. The editor passes DiagramView the placed pages from its drawing.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/EffectChart.tsx
- size: function
- cause: memoized drawing retains only specs, color and exits
- confidence: sure

## Grouping can mint a cluster whose title ID collides with a stage
- where: packages/diagram/src/effect/clusterEdit.ts:69 (nextClusterId)
- scenario: A nodeGraph editor document has a stage named cluster/title and no scene entity named cluster. Group that stage. The edit mints cluster, and the next drawing builds its title as cluster/title, sharing the stage's scene ID. diagramScene throws instead of drawing the group.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/clusterEdit.ts, packages/diagram/src/effect/check.ts
- size: function
- cause: ID allocation ignores generated scene children
- confidence: sure

## A wire can claim the ID of a generated lane
- where: packages/diagram/src/effect/check.ts:44 (assertNoReservedIds)
- scenario: Give a valid audio wire the explicit ID ~lane:audio and draw the pipeline with the lanes look. The reserved-ID check accepts it because it checks stages, ports and groups only. The audio lane has the same ID, and diagramScene throws on the duplicate scene ID. The wire should be caught by the reserved-ID guard and reported by checkPipeline.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/check.ts
- size: function
- cause: reserved namespace checks omit explicit wire IDs
- confidence: sure

## Files read
packages/diagram/src/effect/EffectChart.tsx
packages/diagram/src/effect/EffectEditor.tsx
packages/diagram/src/effect/chainEdit.ts
packages/diagram/src/effect/check.ts
packages/diagram/src/effect/clusterEdit.ts

<!-- done: 11 findings, files read: 5 -->
