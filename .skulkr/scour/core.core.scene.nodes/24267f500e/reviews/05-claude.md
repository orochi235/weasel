# Findings: core.core.scene.part2_1

## createNestedHitTester picks hidden nodes and nodes on hidden layers
- where: packages/core/src/core/scene/nestedHit.ts:67 (hitLeaf)
- scenario: a scene adapter whose `getNodes()` returns every node, one of them carrying `hidden: true` (or tagged to a layer with `visible: false`) drawn over the click point → `hitLeaf` returns the hidden node, so `pickOutermost`/`pickBest` select something not drawn. It should skip it, as painting and every other pick do through `nodeGates` (whose module comment says picking asks there). Only `pickable === false` and `isGroup` are skipped.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nestedHit.ts
- size: function
- cause: hit scan does not consult nodeGates (hidden/locked)
- confidence: likely

## createNestedHitTester can answer a page, the page run, or a locked ancestor as the pick
- where: packages/core/src/core/scene/nestedHit.ts:83 (pickOutermost), :88 (pickBest)
- scenario: content placed on a page (parent chain leaf → page → page run) → `pickOutermost` returns `ancestorChain(leaf)[0]`, the page run, which the gates say is never selected or picked; likewise a leaf under a locked group returns the locked group. Expected: the outermost ancestor that is in reach (skip `structure`, refuse `locked`), as `LockGuard.reachable` would filter.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nestedHit.ts
- size: function
- cause: ancestor chain ignores page structure and lock gates
- confidence: likely

## Files read
packages/core/src/core/scene/layoutPass.ts
packages/core/src/core/scene/layoutTypes.ts
packages/core/src/core/scene/lockGuard.ts
packages/core/src/core/scene/minSize.ts
packages/core/src/core/scene/nestedHit.ts
packages/core/src/core/scene/nodeAsShown.ts
packages/core/src/core/scene/nodeFlags.ts
packages/core/src/core/scene/nodeFnFields.ts
packages/core/src/core/scene/nodeFnTypes.ts
packages/core/src/core/scene/nodeGates.ts
packages/core/src/core/scene/nodeLod.ts
packages/core/src/core/scene/nodeMemo.ts
packages/core/src/core/scene/nodeStore.ts

<!-- done: 2 findings, files read: 13 -->
