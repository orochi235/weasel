# Weasel code review — `core.canvas.reach`

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Consistency across retries and ordinary state transitions. Findings are based on source inspection.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 7 | 7 |

## REACH-001 — A failed refresh consumes the change token

**Severity** Medium  
**Location** `packages/core/src/canvas/reach/reachTree.ts:69`

**Behavior.** If a pose or copy callback throws during a refresh, a later `ensure()` can report success with a partially built tree or stale bounds. Affected nodes can remain missing from rendering or picking after the callback recovers.

**Evidence.** `ensure()` stores `changed.token` before `buildAll()` and again before incremental damage reporting, `apply()`, and `drain()`. `buildAll()` installs a new `ReachBoxes` before populating it. The scene source invokes `painted(node)` and `copiesFromPose` outside its bounds exception handler. With no intervening scene edit, the next `ensure()` can receive an empty change set and return at line 75 without repairing the index.

## REACH-002 — Coalesced reparenting can freeze the canvas

**Severity** High  
**Location** `packages/core/src/canvas/reach/reachTree.ts:158`

**Behavior.** A sequence of valid edits can hang the next reach refresh. Start with root group A containing group B. Edit A, move B to the root, then move A under B before the index refreshes.

**Evidence.** The touch journal keeps content IDs in first-touch order, so `Tree.apply()` processes A before B. It sets A’s cached parent to B while B still points to A. When processing B, line 159 enqueues B’s old parent, A, before replacing B’s parent pointer. `reachBoxes.ts:35` follows the cached parent chain until `null`, so it loops through A and B indefinitely.

## REACH-003 — Copy bounds use the pose before draw-time quantization

**Severity** Medium  
**Location** `packages/core/src/canvas/reach/sceneVisibility.ts:173`

**Behavior.** A pose-dependent copy can disappear near the viewport edge when draw-time quantization moves the copy into view.

**Evidence.** The reach source applies `drawnAt` to own bounds at lines 154–164, but computes copy transforms from `painted(node)` at line 173. `buildSceneTree.ts:225` computes the rendered copies from `drawn`, which incorporates the output-grid rule at line 250. When only the drawn copy reaches the viewport, the indexed container can be rejected before the renderer visits it.

## REACH-004 — Copies across parallax layers are bounded in the wrong plane

**Severity** Medium  
**Location** `packages/core/src/canvas/reach/reachBoxes.ts:162`

**Behavior.** A copy of a child on another parallax layer can be culled while visible. For example, a translation can move the true copy twice as far along the child layer’s x axis as the reach box moves.

**Evidence.** The reach calculation applies one affine directly to the union of child boxes, while `sceneVisibility.ts:247` tests that result against each child layer’s own world region. The renderer carries each copy from its container’s plane into the descendant’s plane at `buildSceneTree.ts:59`. `planeClips.ts:45–47` conjugates the affine by the plane conversion. A conversion with an x-scale of two doubles the effective x translation, which the indexed box misses.

## REACH-005 — Layer reorder can reuse boxes built at the wrong octave

**Severity** Medium  
**Location** `packages/core/src/canvas/reach/sceneVisibility.ts:240`

**Behavior.** After reordering two layers and zooming, a screen-sized stroke can disappear at the viewport edge because its layer reuses boxes measured at a higher scale.

**Evidence.** The cache key contains only the sequence of scale pairs. The cached tree retains the original map from layer IDs to views. For example, layers A and B at octaves 1 and 2 produce the same key as layers B and A at octaves 1 and 2. `treeFor()` accepts that exact key without checking the layer-to-octave mapping, and a scene-triggered rebuild still uses the old source’s map. A’s boxes remain measured at octave 1 in this example, while B’s are measured at octave 2 even though B now draws at octave 1.

## REACH-006 — Panning can leave custom paint bounds stale

**Severity** Medium  
**Location** `packages/core/src/canvas/reach/sceneVisibility.ts:238`

**Behavior.** A custom painter whose output depends on the view origin can vanish when panning within the same zoom octave. A painter that keeps a decoration at a fixed offset from the viewport origin is one example.

**Evidence.** `PaintBoundsFn` receives a full `View` at `paintCull.ts:11–13`. The reach source passes the captured octave view to the callback at `sceneVisibility.ts:156–160`. Panning changes the region at line 247 while leaving the tree key unchanged, and `treeFor()` returns the original tree. Its old box can miss the new region even when the callback would place the decoration inside it for the current view.

## REACH-007 — Coarse tile bakes can draw beyond the damage box

**Severity** Medium  
**Location** `packages/core/src/canvas/reach/tileDamage.ts:18`

**Behavior.** After moving, editing, or removing a thick screen-sized stroke, a coarse tile can retain pixels from the old stroke where they spill across a tile boundary.

**Evidence.** Tile damage always measures paint at `1/16` world-to-screen scale. Floor tiles can bake below that scale because `packages/tiles/src/scheme.ts:158–164` chooses their level from the content span. `tileSplit.ts:69–74` uses the tile’s actual scale to draw, so a screen-sized stroke extends farther in world units at those levels. The host dirties only the reported boxes plus the gutter at `tileHost.ts:114–117`. A stroke that extends beyond that padding can leave a neighboring tile clean.

## Files read

- `packages/core/src/canvas/reach/reachRegion.ts`
- `packages/core/src/canvas/reach/boxes2d.ts`
- `packages/core/src/canvas/reach/reachTree.ts`
- `packages/core/src/canvas/reach/reachTypes.ts`
- `packages/core/src/canvas/reach/reachBoxes.ts`
- `packages/core/src/canvas/reach/tileDamage.ts`
- `packages/core/src/canvas/reach/wideChildren.ts`
- `packages/core/src/canvas/reach/sceneVisibility.ts`
- `packages/core/src/canvas/reach/reachCopies.ts`
- `packages/core/src/canvas/reach/reachRec.ts`

<!-- done: 7 findings, files read: 10 -->
