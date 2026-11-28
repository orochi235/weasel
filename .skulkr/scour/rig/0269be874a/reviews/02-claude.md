## The active joint is kept by name alone, so it carries over to a different rig that has a joint with the same name
- where: packages/rig/src/bone/rigEditState.ts:25 (createRigEditState); read by packages/rig/src/bone/boneActions.ts:31 (activeIn) and packages/rig/src/weight/weightActions.ts:88 (activeJoint)
- scenario: The scene has two rigs, each drawn with the bone tool, so each has joints named `joint` and `joint2` (`addJoint` names joints from the same sequence on every skeleton). The user picks `joint2` on rig A, then selects rig B, and either (a) drags with the bone tool on empty canvas, or (b) drags with the weight tool. In (a), `activeIn` finds `joint2` in B, so the drag draws a new bone out of B's `joint2` when it should start a new root at the press. In (b), the brush paints B's `joint2` weights, which the user never picked; nothing in either overlay showed it as picked, since it was picked on A. The active joint should be cleared, or kept per rig, when `rig()` starts answering a different node.
- evidence: read
- severity: medium
- fix: packages/rig/src/bone/rigEditState.ts, packages/rig/src/bone/boneActions.ts, packages/rig/src/weight/weightActions.ts
- size: function
- cause: active joint not keyed by rig node id
- confidence: likely

## The weight overlay colors every dot as zero weight when the active joint is not in the skeleton, where it should draw them gray
- where: packages/rig/src/weight/weightOverlay.ts:45 (createWeightOverlay draw); packages/rig/src/weight/useWeightTool.ts:65 (`active: state.active`)
- scenario: The active joint names one that is gone: it was removed by an undo after it was picked, or it belongs to another rig after the selection changed. The overlay's `active()` still returns that name, so `jointShares` returns all zeros and every dot is drawn in the cold color, as if the joint were active and weighed nothing. `weight.paint` treats the same state as "no joint active" (`activeJoint` checks the name against the skeleton), and the doc says "With no joint active the dots are gray". The overlay and the actions answer "is a joint active" in two different ways.
- evidence: read
- severity: low
- fix: packages/rig/src/weight/useWeightTool.ts
- size: line
- cause: overlay reads raw state.active, not the skeleton-checked activeJoint
- confidence: sure

## `weight.paint` start ignores `ctx.params`, but each move merges it in, so a `begin()` with `radiusPx` sizes the first dab wrong
- where: packages/rig/src/weight/weightActions.ts:141 (weight.paint start)
- scenario: A UI-driven `ActionsRegistry.begin('weight.paint', { radiusPx: 80 })`, which populates `InvocationCtx.params`. `start` reads only `resolveParams(opts?.params)`, so the press dab and the brush-ring cursor use the default 24 px. `onMove` then merges `move.params` and switches to 80 px. The start should read `{ ...resolveParams(opts?.params), ...params }` too.
- evidence: read
- severity: low
- size: line
- cause: start and onMove resolve params differently
- confidence: likely

## The tools' overlay subscriptions read `subscribe` once, so a `subscribe` option added or changed after mount is never listened to
- where: packages/rig/src/bone/useBoneTool.ts:63 (env.listen); packages/rig/src/weight/useWeightTool.ts:58 (listen)
- scenario: A consumer passes `subscribe` only once some state is ready (it is `undefined` on first render), or passes a new function later. The layer subscribes once, when the renderer mounts it, and `listenAll` captures the `opts.current.subscribe` it finds at that moment. The later `subscribe` is never called, so a change in the selection or rig made outside the scene does not repaint the overlay. A stable wrapper that forwards to `opts.current.subscribe` would not fix this either: it would still be bound to the old listener. The layer has to resubscribe when the option changes, or the env has to depend on it.
- evidence: read
- severity: low
- size: function
- cause: subscription source captured at subscribe time
- confidence: likely

## Files read
packages/rig/src/actionParamSchema.ts
packages/rig/src/bone/boneActions.ts
packages/rig/src/bone/boneOverlay.ts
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

<!-- done: 4 findings, files read: 16 -->
