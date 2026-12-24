## Nested picking returns an ancestor explicitly marked unpickable
- where: packages/core/src/core/scene/nestedHit.ts:65 (ancestorChain)
- scenario: Put a pickable mark in a group with pickable: false and hit the mark. The leaf scan accepts the mark, then pickOutermost and plain pickBest return the unpickable group, and an Alt step can also land on it. The pick should step over the unpickable ancestor.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nestedHit.ts
- size: line
- cause: pickability checked only for leaf candidates
- confidence: sure

## Nested picking ignores scene layer visibility and locks
- where: packages/core/src/core/scene/nestedHit.ts:57 (gatesNow)
- scenario: In the documented adapter-based select tool setup, put a mark over another mark and hide or lock the top mark's layer. If getNodes still lists both scene nodes, the top mark wins the scan even though the scene's gates exclude it. Filtering the result in the scene selection cannot recover the mark underneath. The adapter has no declared way to supply layers to the gates.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nestedHit.ts
- size: design
- cause: gate source omits layer state
- confidence: sure

## Peer removals accumulate retained ID entries for the life of the history
- where: packages/core/src/core/scene/nodeLineage.ts:96 (createPeerTakes)
- scenario: Keep a scene open while a peer repeatedly creates and permanently deletes distinct marks. Each peer removal stores the ID and a WeakRef. Collection can release the mark but leaves both the ID and the WeakRef in the map. With no corresponding restorations or history clear, these entries grow with every deletion.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nodeLineage.ts
- size: function
- cause: weak values with permanently retained keys
- confidence: sure

## Nested hit testing can pick geometry replaced by a boolean group
- where: packages/core/src/core/scene/nestedHit.ts:75 (hitLeaf)
- scenario: Give the tester a scene adapter containing a subtracting boolean group and its operands. Click in the cutout, inside an operand's bounds and outside the painted result. The leaf scan accepts the swallowed operand, so Alt can select it directly and a plain click can select its group even if the adapter's isGroup predicate skips the group body. The operand should contribute no hit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nestedHit.ts
- size: line
- cause: leaf scan checks visibility without checking drawn parts
- confidence: sure

## Layout frame methods lose their receiver when the scene normalizes them
- where: packages/core/src/core/scene/layoutPass.ts:78 (resolveLayoutFrame)
- scenario: Pass a class instance implementing LayoutFrame for a custom pose, with bounds reading the instance's unit conversion and remap using the same conversion. The scene copies those methods onto a new object and calls them with that object as this. The conversion is missing, or a private field access throws, on the first layout. Calling the hooks on the supplied frame would preserve its configuration.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/layoutPass.ts
- size: function
- cause: frame hooks copied without preserving their receiver
- confidence: sure

## Files read

packages/core/src/core/scene/layoutPass.ts
packages/core/src/core/scene/layoutTypes.ts
packages/core/src/core/scene/layoutWriters.ts
packages/core/src/core/scene/lockGuard.ts
packages/core/src/core/scene/minSize.ts
packages/core/src/core/scene/nestedHit.ts
packages/core/src/core/scene/nodeAsShown.ts
packages/core/src/core/scene/nodeFlags.ts
packages/core/src/core/scene/nodeFnFields.ts
packages/core/src/core/scene/nodeFnTypes.ts
packages/core/src/core/scene/nodeGates.ts
packages/core/src/core/scene/nodeLineage.ts
packages/core/src/core/scene/nodeLod.ts
packages/core/src/core/scene/nodeMemo.ts
packages/core/src/core/scene/nodeStore.ts

<!-- done: 5 findings, files read: 15 -->
