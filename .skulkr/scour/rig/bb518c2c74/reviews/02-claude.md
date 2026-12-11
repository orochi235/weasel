## Weight and bone tools detach `RigEditState` methods from their object, so a consumer state built as a class loses `this`
- where: packages/rig/src/weight/useWeightTool.ts:61 (useWeightTool env: `painted: state.painted, paint: state.paint`), also packages/rig/src/weight/useWeightTool.ts:67 and packages/rig/src/bone/useBoneTool.ts:68 (`listenAll(..., state.listen, ...)`)
- scenario: a consumer passes `state` as its own `RigEditState` implemented as a class (the interface is exported and `options.state` invites a custom one). `env.paint(next)` / `env.painted()` and the overlays' subscription call the methods unbound, so `this` is undefined → a throw on the first stroke, or the overlay never subscribes. `createRigEditState` works only because it builds closures.
- evidence: read
- severity: low
- fix: packages/rig/src/weight/useWeightTool.ts, packages/rig/src/bone/useBoneTool.ts
- size: line
- cause: unbound method references
- confidence: likely

## `createLiveSubscribe.setSource` still calls a listener that an earlier listener unsubscribed in the same pass
- where: packages/rig/src/bone/liveSubscribe.ts:29 (setSource)
- scenario: a source changes while two listeners are live; the first one's callback unsubscribes the second (say, an overlay layer torn down when it repaints). The loop goes over a snapshot `[...live]`, so the second callback runs after it unsubscribed. It should skip entries that are no longer in `live`.
- evidence: read
- severity: low
- fix: packages/rig/src/bone/liveSubscribe.ts
- size: line
- cause: notify over snapshot without membership check
- confidence: sure

## Files read
packages/rig/src/actionParamSchema.ts
packages/rig/src/bone/boneActions.ts
packages/rig/src/bone/boneOverlay.ts
packages/rig/src/bone/liveSubscribe.ts
packages/rig/src/bone/placedRig.ts
packages/rig/src/bone/rigEditState.ts
packages/rig/src/bone/useBoneTool.ts
packages/rig/src/icons.gen.ts
packages/rig/src/icons.table.ts
packages/rig/src/index.ts
packages/rig/src/kitSettings.ts
packages/rig/src/pbt.fixture.ts
packages/rig/src/toolSets.ts
packages/rig/src/useRigTools.ts
packages/rig/src/weight/useWeightTool.ts
packages/rig/src/weight/weightActions.ts
packages/rig/src/weight/weightOverlay.ts

<!-- done: 2 findings, files read: 17 -->
