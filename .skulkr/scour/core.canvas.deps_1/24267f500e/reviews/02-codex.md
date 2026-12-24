# core.canvas.deps_1

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Ownership handoffs and cleanup, followed by user-visible correctness and reliability.  
**Snapshot verification** The supplied snapshot has no Git metadata, so I used the requested SHA as its identifier.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 3 | 3 |

## WZ-ANCHOR-MARQUEE-OWNERSHIP — An old marquee overwrites the new path’s anchor selection

**Location** `packages/core/src/canvas/deps/editAnchors.ts:115`  
**Severity** Medium

**Behavior** If the canvas switches from path A to path B during an anchor marquee, the old drag can select anchors on B using A’s geometry. Cancelling the drag can restore A’s original anchor indices on B.

**Evidence** The marquee action retains the dep, path geometry, and original selection at drag start, then uses that dep for moves and cancellation. The dep’s selection and marquee setters at lines 115–134 write to `stateRef.current` whenever any path is being edited. The canvas’s `setPathEdit` changes the target and clears the previous marquee, so a subsequent callback from the old drag can overwrite the new state. See `packages/path-tools/src/pathEdit/anchorEditing.ts:281` and `packages/core/src/canvas/SceneCanvas/useSceneCanvasPathEdit.ts:43`.

## WZ-GROUP-LEAVE-RESTORE — Leaving all groups can leave a deleted group eligible to reopen

**Location** `packages/core/src/canvas/deps/enteredGroup.ts:80`  
**Severity** Low

**Behavior** After deleting the last surviving group in the entered chain, calling `leaveAll()` can still leave the canvas primed to reenter that group when undo restores it. The restored scope changes which nodes the user can pick.

**Evidence** `get()` filters the retained chain against the current scene at line 53. When every entry is absent, `leaveAll()` returns before clearing the chain. Undo makes the restored group eligible again, and the scene subscription at lines 62–64 announces the resulting scope change.

## WZ-AREA-CLIP-OVERLAP — Marquee selects objects whose overlapping portion is clipped away

**Location** `packages/core/src/canvas/deps/hitTestArea.ts:150`  
**Severity** Medium

**Behavior** A marquee can select an object even when every part of the object inside the marquee is hidden by an ancestor clip.

**Evidence** `clipAdmits` tests whether the clip intersects the object bounds and whether it intersects the marquee bounds independently. The walk combines those answers with a separate hit against the unclipped object. For example, with a triangular clip bounded by `x ≥ 0`, `y ≥ 0`, and `x + y ≤ 10`, a rectangular object spanning `x=6–9, y=1–8` and a marquee spanning `x=1–8, y=6–9` each intersect the clip. Their shared region starts at `(6, 6)` and lies entirely outside it. All three checks pass. See `packages/core/src/canvas/pickReach.ts:45`.

## Files read

- `packages/core/src/canvas/deps/dispatcher.ts`
- `packages/core/src/canvas/deps/dispatchSources.ts`
- `packages/core/src/canvas/deps/insertParent.ts`
- `packages/core/src/canvas/deps/editAnchors.ts`
- `packages/core/src/canvas/deps/hitTestArea.ts`
- `packages/core/src/canvas/deps/colorAt.ts`
- `packages/core/src/canvas/deps/chromeRules.ts`
- `packages/core/src/canvas/deps/enteredGroup.ts`
- `packages/core/src/canvas/deps/geometryProjection.ts`
- `packages/core/src/canvas/deps/debug.ts`
- `packages/core/src/canvas/deps/insertFactories.ts`
- `packages/core/src/canvas/deps/changes.ts`
- `packages/core/src/canvas/deps/index.ts`
- `packages/core/src/canvas/deps/ingestion.ts`

<!-- done: 3 findings, files read: 14 -->
