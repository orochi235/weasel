## `kit:add` and `kit:move` leave a half-applied node when they throw partway, and the rollback never takes it back
- where: packages/core/src/core/scene/kitOps.ts:212 (registerAdd apply), packages/core/src/core/scene/kitOps.ts:72 (movesNode)
- scenario: `scene.replay([{ name: 'kit:add', args: { id: 'n', parent: 'p', … } }])` on a scene that does not hold `p` (the diverged-replay case `SceneReplay.replay` documents as all-or-nothing). `apply` runs `state.nodes.set('n', node)` and then `attach('n', 'p', i)`, whose `siblingsOf('p')` → `requireNode('p')` throws. `appliedLog.atomically` takes back only the ops it logged, and the throwing op never got that far, so `n` stays in `state.nodes`. It sits in no parent's `children` and not in `roots`, with `parent: 'p'` pointing at nothing. A later `add` of `n` then throws "id collision", and `get('n')` answers a node that renders nowhere. `kit:move` has the same shape: `detach(id)` succeeds, `attach(id, joined, …)` throws on a missing `joined`, and the node is left out of every child list with its old `parent`. A redo of a restored history against a diverged scene reaches the same path. The op should check its parent before it mutates anything, or undo its own partial write before rethrowing.
- evidence: read (nodeStore.ts attach/siblingsOf, appliedLog.ts atomically)
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: function
- cause: op mutates before validating, not self-atomic
- confidence: likely

## A `kit:remove` naming a node the scene lacks detaches the nodes before it and leaves them orphaned
- where: packages/core/src/core/scene/kitOps.ts:256 (registerRemove apply)
- scenario: a replayed or redone `kit:remove` whose `detached` list is `[a, b]` runs on a scene that holds `a` but not `b`. The first loop runs `detach(a)`, and then `detach(b)` → `requireNode(b)` throws. Because the op itself is not in the applied log, `a` is never re-attached. It stays in `state.nodes`, out of every child list, so it neither renders nor picks, yet `get` still finds it. `SceneReplay` promises all or nothing here ("an op addressing a node this scene does not hold … the ops before it are taken back").
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: function
- cause: op mutates before validating, not self-atomic
- confidence: likely

## `kit:setLayer` revert puts a node on a layer the scene may not hold, without checking it
- where: packages/core/src/core/scene/kitOps.ts:99 (registerSetLayer revert)
- scenario: `apply` checks `env.requireLayerIndex(to)`, but `revert` writes `from` with no check. A replayed `revert:kit:setLayer` (the `observe` stream forwards undo inverses) arrives at a scene that lacks the `from` layer. The node's `layer` becomes an unknown id, nothing throws, so the replay "succeeds". From then on every `requireLayerIndex(node.layer)` call (setLayer, moveLayer's order check, render order) throws or misreads. Revert should check `from` the same way apply checks `to`.
- evidence: read
- severity: low
- size: line
- cause: missing validation on one side of the op
- confidence: likely

## `idsNamedBy` throws on a malformed `kit:remove` payload after `restoreHistory` has already replaced the stacks
- where: packages/core/src/core/scene/historyIds.ts:17 (idsNamedBy); packages/core/src/core/scene/historyFacade.ts:162 (restoreHistory)
- scenario: a best-effort restore is given a corrupt saved file whose `kit:remove` args have `nodes: [null]`, or `nodes` as a non-iterable object. `engine.restore` keeps the entry because `kit:remove` is a registered kind. `idsNamedBy` then runs `n.id` on `null`, or `for…of` on a non-iterable, and throws a TypeError. That leaves the stacks replaced, `named` stale (so a minted id can collide with one a restored redo brings back), no notify, and the "best-effort" caller hit by an exception. The walk should skip entries that are not objects and arrays that are not arrays.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/historyIds.ts
- size: line
- cause: unguarded shape assumption on persisted input
- confidence: likely

## The cycle guard `resolving` is one module-global set of bare node ids, shared by every scene and both readings
- where: packages/core/src/core/scene/effectivePose.ts:73 (resolving), :112 (derivedPoseIn)
- scenario: a `derivePose` that reads another scene, or the other reading of the same scene, while it runs. For example, it calls `documentPose(scene, dep)` or `effectivePose(otherScene, …)`, where that pass reaches a node with the same id as one already on the stack. That reaches `resolving.has(id)` and counts as a cycle: the inner node falls back to its authored pose, and the outer one's memo slots are dropped. Ids are per scene (`'g'`, `'a'` recur across scenes and editing sessions), so the key should include the source and the reading. Exotic, since it needs a derivation that reads across scenes or readings.
- evidence: read
- severity: low
- size: function
- cause: guard keyed on id alone
- confidence: likely

## Files read
packages/core/src/core/scene/editingSession.ts
packages/core/src/core/scene/effectivePose.ts
packages/core/src/core/scene/fieldEdits.ts
packages/core/src/core/scene/fontReads.ts
packages/core/src/core/scene/frameFixture.ts
packages/core/src/core/scene/historyFacade.ts
packages/core/src/core/scene/historyForm.ts
packages/core/src/core/scene/historyIds.ts
packages/core/src/core/scene/index.ts
packages/core/src/core/scene/inheritedPaint.ts
packages/core/src/core/scene/kitOps.ts
packages/core/src/core/scene/kitRegistry.ts
packages/core/src/core/scene/layerOps.ts
packages/core/src/core/scene/layerStack.ts
packages/core/src/core/scene/layerTypes.ts

<!-- done: 5 findings, files read: 15 -->
