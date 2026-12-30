## Batch dispatch can omit a history label required by the adapter
- where: packages/core/src/core/adapters/types.ts:148 (AreaSelectAdapter.applyOps)
- scenario: An adapter that implements both the move and area-select slices and requires a history label in its batch handler satisfies MoveAdapter. A caller holding the area-select slice may omit that label, so the documented compatibility cannot be relied on. dispatchApplyBatch also accepts that move adapter and forwards undefined when called without a label.
- evidence: read
- severity: low
- fix: packages/core/src/core/applyOps.ts
- size: design
- cause: incompatible batch label contracts
- confidence: sure

## A reloaded cell can lose its group when the neighboring cell is evicted
- where: packages/core/src/core/stream/streamScene.ts:116 (streamScene)
- scenario: Use the existing cross-cell setup where cell 0 supplies group p and cell 1 supplies its child c. Evict cell 0 while cell 1 remains held, transferring p to cell 1. Pan back to show both and let cell 0 reload. Its load skips p because it already exists, so the new payload owns nothing. Then show only cell 0 and evict cell 1. The release removes p along with c even though cell 0 is held and still wants p.
- evidence: read
- severity: medium
- size: function
- cause: reload skips transferred nodes without reclaiming ownership
- confidence: sure

## Redo can lose the streamed parent of a recorded insertion
- where: packages/core/src/core/stream/streamScene.ts:102 (streamScene)
- scenario: Add a document mark under a loaded streamed group through scene.add, undo the insertion, pan far enough to evict the group, then redo while its cell is unloaded. The edit pass never adopts the group for this insertion. The group has no live child during eviction, so the release deletes it and redo cannot restore the mark under its recorded parent.
- evidence: read
- severity: medium
- size: design
- cause: adoption omits references held by recorded insertions
- confidence: sure

## Stream subscribers miss changes to the streamed node count after an edit
- where: packages/core/src/core/stream/streamScene.ts:94 (streamScene)
- scenario: Subscribe a counter to a settled stream, then move one of its nodes with scene.setPose while leaving the camera stationary. Adoption removes it from streamed, so stats().nodes falls, but only the tile stream emits notifications. The displayed count stays stale until the next tile event or update.
- evidence: read
- severity: medium
- size: function
- cause: adoption bypasses the stats notifier
- confidence: sure

## Reloading a cell duplicates edited nodes whose IDs the scene generated
- where: packages/core/src/core/stream/streamScene.ts:116 (streamScene)
- scenario: Return a mark without an id using the declared AddNodeSpec contract. Edit the mark, evict its cell and return. The edited mark survives with its generated id, and the same source item is added a second time under a fresh id. A stream source needs a stable id for each item if an edited copy is to survive on its own.
- evidence: read
- severity: medium
- size: design
- cause: source specs allow missing stable identity
- confidence: sure

## Zooming out can enqueue hundreds of thousands of individual cell loads
- where: packages/core/src/core/stream/streamScene.ts:72 (streamScene)
- scenario: Stream a fine grid with 10-unit cells and zoom a 640 by 400 canvas to the kit's ordinary 0.1 scale. The view spans about 256,000 cells. The fixed-level scheme makes TileStream enumerate and sort all of them synchronously and treats all of them as exempt from the maxCells limit. The view stalls and the stream can keep requesting and accumulating the entire grid even with maxCells set to 64.
- evidence: read
- severity: medium
- size: design
- cause: fixed cell level has no bounded wide-view loading policy
- confidence: sure

## A queued mouse sample can publish after switching to stylus-only mode
- where: packages/core/src/core/stylus/usePointerStylus.ts:110 (listen)
- scenario: While stylusOnly is false, deliver two mouse moves inside one throttling interval and then render with stylusOnly true before the trailing timer fires. The timer publishes the mouse sample under the new pen-only configuration, because only onMove checks the option.
- evidence: read
- severity: low
- size: line
- cause: trailing callback uses stale eligibility
- confidence: sure

## A second pointer leaving clears hover while the first pointer stays
- where: packages/core/src/core/stylus/usePointerStylus.ts:120 (listen)
- scenario: Keep a mouse over the target, then touch that element and lift the finger. The touch pointer leaves and clears hovering even though the mouse never left and subsequent mouse moves preserve the false flag.
- evidence: read
- severity: medium
- size: function
- cause: one hover boolean for multiple pointer identities
- confidence: sure

## Legal selection briefly publishes a group and its child together
- where: packages/core/src/core/selection/legalSelection.ts:51 (legalSelection.add)
- scenario: Pass a multiple-selection API backed by createSelectionStore to a canvas. With a group selected, add its child through the legal view. The child passes the single-id check, so api.add publishes both IDs to the external store's synchronous listeners before settle removes the child. The same operation on the scene's own selection never publishes that pair. Toggle and range clicks have the same write-then-filter gap.
- evidence: read
- severity: medium
- fix: packages/routing/src/vocabulary.ts, packages/editing/src/selection/useSelection.ts
- size: design
- cause: legality applied after writing to the underlying store
- confidence: sure

## Selection views can call consumer methods with the wrong receiver
- where: packages/core/src/core/selection/readOnlySelection.ts:25 (readOnlySelection)
- scenario: Supply a SelectionApi implemented by a class whose get and contains use a private field, then read it through a read-only selection view. The copied methods receive the view as their receiver and throw. On the legal selection view, remove, clear and intentOf have the same problem. Both wrappers accept a structural SelectionApi, including methods that use their receiver.
- evidence: read
- severity: medium
- fix: packages/core/src/core/selection/legalSelection.ts
- size: function
- cause: instance methods copied without forwarding their receiver
- confidence: sure

## Multi-selection bounds include members the view does not draw
- where: packages/core/src/core/selection/chromeState.ts:123 (buildChromeState.unionBounds)
- scenario: Select two nodes on painted layers, one of which falls onto a 'none' level-of-detail rung after zooming while the other remains visible. The view provides drawnNow and still has pose bounds for both. ChromeState keeps both in the multi target, and the resize and rotation hit-testers offer the resulting union even where the culled node has no ink.
- evidence: read
- severity: medium
- size: function
- cause: visible selection filters layers without consulting drawnNow
- confidence: sure

## Malformed paired history can throw while checking its form
- where: packages/core/src/core/persistence/sceneDocument.ts:136 (restorePairedHistory)
- scenario: Open a scene document with valid scene data and a matching scene fingerprint, but with its encoded history object replaced by { "__raw": null }. The history passes isPaired, decodes to null, then throws a TypeError at history.form. The loader should reject the malformed pairing or report an unsupported history form without reading a property from null.
- evidence: read
- severity: low
- size: line
- cause: validates the encoded container instead of the decoded history
- confidence: sure

## Equivalent document content can lose its undo history after JSON key normalization
- where: packages/core/src/core/persistence/sceneDocument.ts:71 (sceneFingerprint)
- scenario: Store a scene envelope in a JSON object store that normalizes object member order, or open the same envelope after a JSON formatter sorts keys. A node with data { z: 1, a: 2 } can load as { a: 2, z: 1 }. Its fields and values are unchanged, but fingerprinting the loaded scene hashes a different serialization and restorePairedHistory returns mismatched.
- evidence: read
- severity: medium
- size: design
- cause: state fingerprint depends on JSON member order
- confidence: sure

## Distinct cycle targets compare equal in stableStringify
- where: packages/core/src/core/stableStringify.ts:25 (stableStringify)
- scenario: Compare two objects of shape { child: { back } } as Forge compares story args. In one, back points to the root, and in the other it points to child. The two configurations produce identical text because every back-reference has the same cycle tag, so a change in the referenced object can be missed.
- evidence: read
- severity: low
- size: design
- cause: cycle marker omits the referenced ancestor
- confidence: sure

## Maps and sets from another window lose their contents in stableStringify
- where: packages/core/src/core/stableStringify.ts:34 (stableStringify)
- scenario: Compare maps created by a same-origin iframe or popout from the host. Map instances in that window fail the host's instanceof Map check and fall through to Object.entries, so maps with different entries both serialize as {}.
- evidence: read
- severity: low
- size: function
- cause: collection detection depends on the constructor realm
- confidence: sure

## Shape kind filtering disagrees with its mapped type on accepted fields
- where: packages/core/src/core/shapeKinds.ts:66 (shapeKindsWhere)
- scenario: Ask shapeKindsWhere(SHAPE_KINDS, 'family') for the kinds with a family. The function returns every truthy family, but the accepted type-level query ShapeKindsWhere<typeof SHAPE_KINDS, 'family'> returns never because it only selects true-valued properties. Both accept this field, so the same query has incompatible answers.
- evidence: read
- severity: low
- size: design
- cause: truthiness at runtime versus literal true in the type
- confidence: sure

## A cell with children before parents fails every time it is loaded
- where: packages/core/src/core/stream/streamScene.ts:119 (streamScene)
- scenario: Return a cell's group and child in database row order with the child first. SceneSource.load accepts the list and documents nesting without requiring parents first. scene.add requires the parent already to exist, so the whole cell rolls back and every unchanged retry fails.
- evidence: read
- severity: medium
- size: design
- cause: implicit topological order requirement on source results
- confidence: sure

## An edit rolled back by a later pass can permanently adopt streamed nodes
- where: packages/core/src/core/stream/streamScene.ts:102 (streamScene)
- scenario: Install a validating scene edit pass after the stream and have it reject a position change with an exception. The stream pass adopts the moved node first. The scene rolls the position back when validation fails, but the stream's ownership sets stay changed, so that node survives cell eviction even though its edit never landed.
- evidence: read
- severity: medium
- size: design
- cause: adoption mutates external bookkeeping before transaction commit
- confidence: sure

## A scene change subscriber can edit a newly streamed node before adoption can see it
- where: packages/core/src/core/stream/streamScene.ts:119 (streamScene)
- scenario: Use a scene subscriber to initialize a newly arrived mark through a recorded setData call. The untracked add publishes the scene change before returning ids to the load continuation. The initialization's edit pass still sees no ownership for the mark, so the load registers it as disposable and eviction can remove an object with a recorded edit.
- evidence: read
- severity: medium
- size: function
- cause: scene publishes arrivals before stream ownership is registered
- confidence: sure

## Files read

packages/core/src/core/adapters/testing/rootsTree.ts
packages/core/src/core/adapters/types.ts
packages/core/src/core/applyOps.ts
packages/core/src/core/device/index.ts
packages/core/src/core/device/targets.ts
packages/core/src/core/device/types.ts
packages/core/src/core/device/useDeviceProfile.ts
packages/core/src/core/device/useTargetBasePx.ts
packages/core/src/core/isPlainObject.ts
packages/core/src/core/modifierState.ts
packages/core/src/core/pbt.fixture.ts
packages/core/src/core/persistence/codec.ts
packages/core/src/core/persistence/pbt.fixture.ts
packages/core/src/core/persistence/sceneDocument.ts
packages/core/src/core/selection/chromeColors.ts
packages/core/src/core/selection/chromeState.ts
packages/core/src/core/selection/legalSelection.ts
packages/core/src/core/selection/readOnlySelection.ts
packages/core/src/core/selection/selectionContract.ts
packages/core/src/core/selection/selectionTarget.ts
packages/core/src/core/selection/usePublishSceneSelection.ts
packages/core/src/core/selection/viewerSelection.ts
packages/core/src/core/shapeKinds.ts
packages/core/src/core/stableStringify.ts
packages/core/src/core/stream/streamScene.ts
packages/core/src/core/stream/useSceneStream.ts
packages/core/src/core/stylus/stylus.ts
packages/core/src/core/stylus/usePointerStylus.ts

<!-- done: 19 findings, files read: 28 -->
