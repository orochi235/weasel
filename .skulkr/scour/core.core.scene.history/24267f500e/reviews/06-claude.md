## `kit:add` leaves a ghost node in the map when its parent is missing
- where: packages/core/src/core/scene/kitOps.ts:221 (registerAdd apply)
- scenario: `scene.replay([...])` of another scene's `kit:add` whose `parent` this scene does not hold (the divergence `SceneReplay.replay` documents as all-or-nothing). Apply runs `state.nodes.set(p.id, node)` and then `attach(p.id, p.parent, p.index)`, whose `siblingsOf` → `requireNode(parent)` throws `SceneMembershipError`. The failing op's own partial write is not taken back (rollback reverts only the ops before it), so `p.id` stays in `state.nodes` with no place in the tree: it is in no `children` list and not in `roots`, and it is missing from `dependents`/`childDerived`. A later `add` of that id throws "id collision", and `nodes`/`get` answer a node no walk reaches. It should validate the parent (and the layer, which apply never checks) before writing, or insert into the map only after `attach` succeeds.
- evidence: read (nodeStore.ts:48-70 siblingsOf/attach)
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: function
- cause: map write precedes the throwing attach
- confidence: likely

## `kit:remove` apply half-applies when one detached node is missing
- where: packages/core/src/core/scene/kitOps.ts:262 (registerRemove apply)
- scenario: a replayed `kit:remove` whose `detached` list names several subtrees, the second of which this scene lacks. `for (const d of p.detached) detach(d.id)` detaches the first and then throws on the second. The first node is unlinked from its parent but still in `state.nodes`, and nothing re-attaches it, because the throwing op is not reverted. The scene is left with an orphan where the documented replay contract says it should be left as it was. Validate every id before mutating anything.
- evidence: read
- severity: low
- size: function
- cause: validation interleaved with mutation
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

<!-- done: 2 findings, files read: 15 -->
