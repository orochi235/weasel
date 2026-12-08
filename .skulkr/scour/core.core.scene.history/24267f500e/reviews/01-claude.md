## `kit:add` and `kit:remove` apply change state before a step that can throw, so a failed replay leaves a half-applied op the rollback never sees
- where: packages/core/src/core/scene/kitOps.ts:197 (registerAdd apply), packages/core/src/core/scene/kitOps.ts:236 (registerRemove apply)
- scenario: `scene.replay([{ name: 'kit:add', args: { id: 'n', parent: 'p', ... } }])` on a scene that does not hold `p`, which is the diverged case `SceneReplay.replay` documents. `kit:add` apply runs `state.nodes.set(p.id, node)` and then `attach(p.id, p.parent, p.index)`. `attach` calls `siblingsOf('p')` → `requireNode` and throws `SceneMembershipError`. `appliedLog.atomically` reverts only the ops already logged, and `logApplied` runs after `runOp` returns (recorder.ts:169–170, sceneRecording.ts:85), so this op is never taken back. The scene keeps node `n` in `state.nodes`, but `n` is in neither `roots` nor any `children` list. `scene.get('n')` finds it while the tree walk does not. A later replay or add of `n` then throws "id collision", and the dependents index never learns about it. `kit:remove` apply has the same problem: it detaches each `p.detached` id in turn, so if a later id is not held, the earlier ones are already unlinked from the tree but still sit in `state.nodes`. `kit:addLayer` (layerOps.ts:50) shows the intended pattern: it checks before it mutates.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: function
- cause: map write before the fallible attach; no pre-validation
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

<!-- done: 1 findings, files read: 15 -->
