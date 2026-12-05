# symmetry: blind review findings

## Baking a symmetry group that holds a locked node throws instead of baking
- where: packages/symmetry/src/bake.ts:94 (bakeInBatch), packages/symmetry/src/bake.ts:131 (copySubtree)
- scenario: a symmetry group holds a shape the user locked (`locked: true`), or a locked group with children. `bakeSymmetry` moves each child into the new plain group with `scene.move(child, plain)`. The scene refuses to move a locked node (`scene.lock.test.ts` "move" case throws /locked/), so the whole bake throws. A locked group with children fails at the copy step too: `copySubtree` adds the copy with `locked: true` through `statedFields` and then adds its children under it, which the scene refuses ("add under a locked container"). Core's own `copyOps` (`core/src/interactions/actions/defaults/copySubtree.ts`) handles this case: it strips `locked` and relocks the copy after its children go in. Baking should either move the node inside `scene.unlocked`/relock it the same way, or refuse cleanly.
- evidence: read (scene.lock.test.ts lines 63 and 67; core copyOps relock path)
- severity: medium
- fix: packages/symmetry/src/bake.ts
- size: function
- cause: lock guard not lifted or relocked; reimplements core's copy without its relock step
- confidence: likely

## Dragging the center handle in a frame-composing scene throws when the group holds a locked child
- where: packages/symmetry/src/frames.ts:28 (keepContentsPut), packages/symmetry/src/frames.ts:47 (restorer)
- scenario: in a scene whose composition composes frames, a symmetry group holds a locked shape. Dragging the guide's center handle calls `ctrl.preview` → `write` → `keepContentsPut`, which writes `scene.setPose(n, local)` for every node held in the group's frame so it stays where it drew. `setPose` on a locked node throws (lock guard), so the first `onMove` throws and the drag breaks. `ctrl.update` with a `center` throws the same way, and so does `restorer` on cancel or commit. The lock is meant to stop the user editing that node, not the bookkeeping that keeps it in place while its container moves. These writes should run inside `scene.unlocked(...)`.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/frames.ts
- size: line
- cause: compensating setPose not exempt from the lock guard
- confidence: likely

## Bake drops a copied node's `derivePath` and id-list `dependsOn`, so derived nodes lose their geometry in the copies
- where: packages/symmetry/src/bake.ts:120 (copySubtree)
- scenario: the symmetry group holds a node whose geometry is derived: a diagram connector with `dependsOn: [a, b]` and `derivePath`, or a compound with `dependsOn: 'children'` and `derivePath` but no `derivePose`. `copySubtree` carries `derivePose` only when `dependsOn === 'children'`, and never carries `derivePath` or an id-list `dependsOn`. Each baked copy of that node is therefore a static node with no path function: it draws nothing derived, or a stale path, where the live copy drew the route. Core's `copyOps` carries every field (`{ ...node }`) and remaps an id-list `dependsOn` to the copied ids. Bake answers the same "how is a subtree copied" question a second way and drops fields along the way.
- evidence: read (core copySubtree.ts lines 28 and 66-71; statedFields.ts carries no function fields)
- severity: medium
- fix: packages/symmetry/src/bake.ts
- size: function
- cause: hand-rolled subtree copy omits derive fields and does not remap dependsOn
- confidence: likely

## A dense wallpaper lattice sorts up to a million points on every evaluation of its copies
- where: packages/symmetry/src/wallpaper.ts:94 (latticePoints)
- scenario: the step and row handles each clamp only to a length of 1 (`Math.max(1, …)` in handleDrag.ts). Dragging both close to the center on the default 720×480 extent gives about 721 × 481 ≈ 347k in-extent points, and a larger extent goes up to the 1,050,625-point search budget. Past `limit`, every call copies and sorts all of them with a comparator that computes `Math.hypot` twice per comparison. `copiesFromPose` runs again on every render, pick walk and visibility query, and the guide's `wallpaperLattice` runs it again on each draw. So every frame of the drag does several sorts of hundreds of thousands of points, and the canvas stalls. A selection of the `limit` nearest points, such as a bounded heap or quickselect on squared distance, would avoid that cost.
- evidence: read
- severity: low
- size: function
- cause: full sort of the unbounded candidate list on each call
- confidence: likely

## `reachFrom` multiplies the copy lists of nested groups, and it runs on every guide draw and hover
- where: packages/symmetry/src/frames.ts:69 (reachFrom)
- scenario: the active group holds a wallpaper group, which draws up to 4096 copies, and that holds another. `copies.flatMap(...)` gives 4096 × 4097 ≈ 16.8M affines, and each descendant's four corners are pushed through all of them. `reachFrom` is called from the guide source's `current()`, which runs on every `draw` and every `hitTest`, including pointer hover, so the canvas hangs. With a single nested wallpaper, the cost is still 16k transforms per descendant on every hover.
- evidence: read
- severity: low
- size: function
- cause: no bound on the composed copy list; recomputed per hit test
- confidence: likely

## Files read
packages/symmetry/src/bake.ts
packages/symmetry/src/controller.ts
packages/symmetry/src/frames.ts
packages/symmetry/src/group.ts
packages/symmetry/src/guide.ts
packages/symmetry/src/handleDrag.ts
packages/symmetry/src/index.ts
packages/symmetry/src/kinds.ts
packages/symmetry/src/pbt.fixture.ts
packages/symmetry/src/settings.ts
packages/symmetry/src/wallpaper.ts

<!-- done: 5 findings, files read: 11 -->
