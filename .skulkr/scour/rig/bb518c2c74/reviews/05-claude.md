# rig — blind review findings

## A first bone drawn with a single path selected lands on the path itself, which the weight tool can then never paint
- where: packages/rig/src/useRigTools.ts:26 (rigOfSelection)
- scenario: select one ordinary path (no ancestor has a `skeleton`), press J and drag. `rigOfSelection` answers the path's own id, so `bone.shape` writes `data.skeleton` onto the path node. Switch to W: `weighedPaths` walks `rigMembersOf(scene, rig.id)`, which lists only nodes *under* the rig and never the rig node itself, so the path shows no dots and no stroke ever weighs it. The skeleton is unusable for skinning the very shape the user selected; the fallback should pick a node that can hold members (the parent group, or refuse a leaf), or the rig's own path should count as a member.
- evidence: read (rigOfSelection fallback `scene.get(own) ? own : null`; `rigMembersOf` in packages/core/src/animation/rig/rigNode.ts:126 walks `childrenOf` only)
- severity: medium
- fix: packages/rig/src/useRigTools.ts, packages/rig/src/weight/weightActions.ts
- size: function
- cause: leaf fallback for rig node vs members-are-children rule
- confidence: likely

## A drag that ends back on its press point still commits an "Add bone" with a zero-length bone
- where: packages/rig/src/bone/boneActions.ts:96 (shapeAction onMove/onEnd)
- scenario: with the bone tool, drag from empty canvas and let go at the exact press point (or a drag gesture whose movement nets to zero). `moved` only reflects the last move, and the `!moved` guard applies only when `hit !== null`, so `onEnd` commits `Add bone` with the new joint at the press — on an empty skeleton a root and a child both at the same point. The no-op guard should cover the new-bone case too (no undo entry for a bone of zero length).
- evidence: read
- severity: low
- size: line
- cause: no-op guard only on the move-joint path
- confidence: likely

## Overlays read dot radii from kit settings each frame but never subscribe to them
- where: packages/rig/src/bone/useBoneTool.ts:80, packages/rig/src/weight/useWeightTool.ts:78 (overlay `subscribe`)
- scenario: change `targets.boneJointRadiusPx` or `targets.weightPointRadiusPx` in prefs while the bone or weight tool is active. The layers' `subscribe` is `listenAll(changed, state.listen, subscribe)`; the `KitSettingsStore.subscribe` is not among them and `kitSettings` identity doesn't change, so the dots stay at the old size until something unrelated repaints.
- evidence: read (KitSettingsStore has `subscribe`, packages/react/src/useKitSetting.ts:43)
- severity: low
- fix: packages/rig/src/bone/useBoneTool.ts, packages/rig/src/weight/useWeightTool.ts
- size: line
- cause: settings store missing from layer subscription
- confidence: likely

## An inline `subscribe` option resubscribes every overlay listener and fires all of them on every render
- where: packages/rig/src/bone/liveSubscribe.ts:22 (createLiveSubscribe.setSource), via useLiveSubscribe:37
- scenario: `useRigTools({ scene, subscribe: (fn) => store.on(fn) })` — a fresh arrow each render, and nothing in the option docs asks for a stable one. `useLayoutEffect` calls `setSource` each render; `next !== current`, so every listener is torn down, resubscribed, and called. Each parent render forces an overlay repaint of both tools, and a listener that sets React state loops.
- evidence: read
- severity: low
- fix: packages/rig/src/useRigTools.ts, packages/rig/src/bone/useBoneTool.ts, packages/rig/src/weight/useWeightTool.ts
- size: function
- cause: identity-keyed source swap with forced notify
- confidence: likely

## The weight tool detaches `state.painted` / `state.paint` from a caller's `RigEditState`
- where: packages/rig/src/weight/useWeightTool.ts:58 (env memo)
- scenario: a consumer passes `state` implemented as a class (`RigEditState` is an exported interface) whose `paint`/`painted` use `this`. `env.painted = state.painted` calls it unbound, so the first stroke throws or reads `undefined`. The bone tool calls `state.listen` the same way via `listenAll(..., state.listen, ...)` (useBoneTool.ts:69, useWeightTool.ts:67).
- evidence: read
- severity: low
- fix: packages/rig/src/bone/useBoneTool.ts
- size: line
- cause: unbound method references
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

<!-- done: 5 findings, files read: 17 -->
