## Rig tools call `RigEditState` methods detached, so a caller-supplied state written as a class throws
- where: packages/rig/src/weight/useWeightTool.ts:61 (useWeightTool env: `painted: state.painted, paint: state.paint`); also packages/rig/src/weight/useWeightTool.ts:67 and packages/rig/src/bone/useBoneTool.ts:67 (`state.listen` handed to `listenAll` unbound)
- scenario: `RigEditState` is exported as a public interface and both hooks take `state?: RigEditState`. A consumer implements it as a class (`class MyRigState implements RigEditState { painted() { return this.map } … }`) and passes it in. `env.painted()` / `env.paint(next)` / the overlay's `listen(fn)` then run with `this` undefined and throw on the first stroke or overlay subscribe. They should work for any implementation of the interface. `createRigEditState` hides this because it uses closures.
- evidence: read
- severity: low
- fix: packages/rig/src/weight/useWeightTool.ts, packages/rig/src/bone/useBoneTool.ts
- size: line
- cause: methods passed as detached references
- confidence: sure

## `useLiveSubscribe` resubscribes and fires every listener on each render when given an inline `subscribe`
- where: packages/rig/src/bone/liveSubscribe.ts:37 (useLiveSubscribe), via packages/rig/src/bone/liveSubscribe.ts:22 (setSource)
- scenario: a consumer passes `subscribe={(l) => store.subscribe(l)}` (an inline arrow, the usual way to write it) to `useRigTools`, `useBoneTool` or `useWeightTool`. Each render gives a new function identity, so the layout effect calls `setSource`. That tears down and re-adds every listener and then calls every listener at once, so both tools' overlays repaint on every host render even when nothing changed. The option's doc doesn't ask for a stable function (unlike `share`, which says "Keep it stable across renders"). It should either document that stability is required or forward through a ref, so a new identity doesn't count as a new source.
- evidence: read
- severity: low
- fix: packages/rig/src/bone/liveSubscribe.ts, packages/rig/src/useRigTools.ts, packages/rig/src/bone/useBoneTool.ts, packages/rig/src/weight/useWeightTool.ts
- size: function
- cause: source identity treated as a change of source
- confidence: likely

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
