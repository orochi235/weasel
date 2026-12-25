# core.core.scene.part2_1

**Commit** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Ownership handoffs and cleanup

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 3 | 3 |

## WZ-SCENE-NESTED-PICK-ANCESTOR — Nested picking returns an unpickable ancestor

**Location** `packages/core/src/core/scene/nestedHit.ts:80`  
**Severity** Medium

**Behavior.** Clicking a pickable child can return a container marked `pickable: false`. Alt-clicking can also stop on an unpickable intermediate container.

**Evidence.** The leaf scan checks `pickable` at line 67. `ancestorChain` then collects every parent without checking that flag. `pickOutermost` returns the first entry, and `pickBest` returns either that entry or the next entry after a selected ancestor. Both paths can return a node the tester promises to skip.

## WZ-SCENE-LOCK-DERIVATION — Lock changes leave dependent geometry stale

**Location** `packages/core/src/core/scene/nodeFlags.ts:49`  
**Severity** Low

**Behavior.** A custom connector that changes its route based on an endpoint’s `node.locked` can keep drawing the old route after the endpoint is locked or unlocked. Undo has the same problem.

**Evidence.** Both flag handlers mutate the existing node in place, and both call `invalidateDependents` only for `hidden`. Derivation callbacks receive the dependency’s node through `DerivedDep.node`. The memo recheck in `depMemo.ts` compares node identity, data, layer, pose and any recorded path, paint or child reads. A change to `locked` alone leaves those checks unchanged, so the cached geometry can survive the edit.

## WZ-SCENE-SHOWN-DERIVATION — Dependency invalidation misses the shown node’s memo

**Location** `packages/core/src/core/scene/nodeStore.ts:112`  
**Severity** Low

**Behavior.** A dependent with a data preview can keep drawing geometry based on a dependency’s old visibility. For example, a connector whose derivation reads its endpoint’s `node.hidden` can remain visible after the endpoint is hidden during a connector data preview.

**Evidence.** `nodeFlags.ts` invalidates dependents when `hidden` changes. The store drops pose-keyed slots only on the stored dependent. With a data override active, `effectivePose.ts` instead memoizes the derivation on the copy returned by `nodeAsShown`, which reuses that copy while the dependent and its override are unchanged. The endpoint’s in-place flag change also passes the memo’s dependency recheck, which does not compare `hidden`, so the shown copy can retain the old result.

## Files read

- `packages/core/src/core/scene/nodeFnFields.ts`
- `packages/core/src/core/scene/layoutTypes.ts`
- `packages/core/src/core/scene/nodeAsShown.ts`
- `packages/core/src/core/scene/nodeFlags.ts`
- `packages/core/src/core/scene/layoutWriters.ts`
- `packages/core/src/core/scene/nodeLod.ts`
- `packages/core/src/core/scene/nestedHit.ts`
- `packages/core/src/core/scene/nodeMemo.ts`
- `packages/core/src/core/scene/minSize.ts`
- `packages/core/src/core/scene/nodeFnTypes.ts`
- `packages/core/src/core/scene/lockGuard.ts`
- `packages/core/src/core/scene/nodeStore.ts`
- `packages/core/src/core/scene/nodeGates.ts`

<!-- done: 3 findings, files read: 13 -->
