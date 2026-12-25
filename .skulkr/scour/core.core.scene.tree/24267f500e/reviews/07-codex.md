# `core.core.scene.part3_3`

**Frozen SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Ownership handoffs and cleanup, with a defensive review of user-visible correctness and reliability.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 3 | 3 |

Reviewed the supplied snapshot. It has no Git metadata for independent SHA verification. Findings are based on source inspection.

## SCENE-P3-ADD-PUBLISHES-PARTIAL-NODE

**Location** `packages/core/src/core/scene/treeEdits.ts:140`  
**Severity** Medium

**Behavior.** A direct `scene.add()` can notify subscribers while the new node is missing an unregistered function field such as `derivePath`. A subscriber that builds a view from that notification can keep the incomplete result until another edit triggers a refresh.

**Evidence.** `add()` calls `record()` before `patchNodeFunctions()`. On the bare edit path, `record()` applies the op and calls `notifier.notify()` before returning (`recorder.ts:161–175`). The initial `kit:add` application can restore a function from a registry key or the live payload’s function table (`kitOps.ts:207–220`). For an unregistered function on its first application, neither is populated. The subsequent patch writes the function to the node and saves it for redo without notifying subscribers (`nodeStore.ts:219–234`).

## SCENE-P3-LEGACY-DERIVED-FRAME-OFFSET

**Location** `packages/core/src/core/scene/worldSave.ts:46`  
**Severity** Medium

**Behavior.** Loading a version 1 or 2 scene can shift the children of a container whose pose derives from explicit dependencies. For example, with an authored parent at `x = 10`, a derived parent at `x = 30`, and a child saved at world `x = 50`, the child reloads at `x = 70` under ordinary translation.

**Evidence.** Legacy loading calls `localizeWorldPoses()` (`serialization.ts:153–157`), which subtracts the frame represented by the parent’s authored `pose`. A container with an explicit dependency list still defines a frame because only a container deriving its pose from `'children'` is skipped (`effectivePose.ts:370–376`). Once loaded, scene pose composition uses the parent’s derived document pose when available (`scenePoseAdapter.ts:12–18`, `effectivePose.ts:320–346`). The conversion and the loaded scene therefore use different origins.

## SCENE-P3-EMPTY-CHILDREN-VIEW-STALE

**Location** `packages/core/src/core/scene/treeReads.ts:28`  
**Severity** Low

**Behavior.** A caller holding the documented live `childrenOf()` view of a newly created group never sees the first child added to that group. A fresh `childrenOf()` call sees it.

**Evidence.** `types.ts:71–75` promises that a held `childrenOf()` view reflects subsequent edits. Before the node has a child list, `childrenOf()` returns a standalone empty array. Adding the first child creates a different array on the node and inserts into that array (`nodeStore.ts:48–52`, `nodeStore.ts:64–66`).

## Files read

- `packages/core/src/core/scene/useScene.ts`
- `packages/core/src/core/scene/trivialScene.ts`
- `packages/core/src/core/scene/unitScopes.ts`
- `packages/core/src/core/scene/useEditingSession.ts`
- `packages/core/src/core/scene/useSceneOptions.ts`
- `packages/core/src/core/scene/treeReads.ts`
- `packages/core/src/core/scene/testing/makeScene.ts`
- `packages/core/src/core/scene/treeOrder.ts`
- `packages/core/src/core/scene/strategyView.ts`
- `packages/core/src/core/scene/unionOfChildren.ts`
- `packages/core/src/core/scene/treeEdits.ts`
- `packages/core/src/core/scene/worldSave.ts`
- `packages/core/src/core/scene/treeShape.ts`
- `packages/core/src/core/scene/touchJournal.ts`
- `packages/core/src/core/scene/types.ts`

<!-- done: 3 findings, files read: 15 -->
