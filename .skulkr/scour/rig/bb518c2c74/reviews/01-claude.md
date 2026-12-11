## A bone drag that ends back at its press commits a zero-length bone (and, with no joint active, a stacked root)
- where: packages/rig/src/bone/boneActions.ts:96 (shapeAction, `onMove` / `onEnd`)
- scenario: with the bone tool, press on empty canvas, drag away, and release back at the press point (or within the same world point). `moved` is reassigned on every move, so it reflects only the last frame's delta from the press, and `onEnd` only consults it when `hit !== null`. For a new bone (`hit === null`) the commit runs anyway: an "Add bone" undo entry with a child joint lying on its parent. With no active joint it also adds a root and a child at the same point; since `screenJointAt` takes the later joint on a tie (`d <= bestD`), the root can't be picked by clicking until the child is dragged off it. A drag that returns to its start should add nothing, the way a returned joint-move already commits nothing.
- evidence: read
- severity: low
- size: line
- cause: `moved` only checked on the hit path; zero net offset not treated as "no bone"
- confidence: sure

## The tools pass `RigEditState` methods around unbound, so a class that implements the public interface breaks
- where: packages/rig/src/weight/useWeightTool.ts:58 (useWeightTool `env`: `painted: state.painted, paint: state.paint`; `listenAll(state.listen, …)` at :65); packages/rig/src/bone/useBoneTool.ts:66 (`listenAll(…, state.listen, …)`)
- scenario: a consumer passes `state` as an instance of their own class that implements the exported `RigEditState` interface, with methods that use `this`. `env.paint(next)` and `env.painted()` run with `this` undefined and throw on the first dab, and the overlay's `subscribe` throws inside `state.listen`. Only `createRigEditState`, which uses closures, works. The interface is exported, and `useRigTools` and `useBoneTool` document `state` as caller-supplied.
- evidence: read
- severity: low
- fix: packages/rig/src/weight/useWeightTool.ts, packages/rig/src/bone/useBoneTool.ts
- size: line
- cause: method references detached from their receiver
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
