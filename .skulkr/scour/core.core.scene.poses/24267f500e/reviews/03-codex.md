# core.core.scene.part2_3

**Revision** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Ownership handoffs and cleanup  
**Verification** The 13 listed files matched the frozen commit byte for byte. Findings are based on source inspection.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 7 | 7 |

## SCENE-RECONCILE-01 — Replacing a node deletes scene-authored dependents

**Severity** High  
**Location** `packages/core/src/core/scene/reconcileSpecs.ts:32`

**Behavior.** Changing a supplied node’s `pickable` flag can permanently delete a child or dependent edge created interactively in the scene.

**Evidence.** `needsReplace` treats a `pickable` change as a replacement. `scene.removalClosure` includes live descendants and dependents, and `removeMany` deletes the entire closure. The rebuild loop visits only `next`, so a scene-authored node absent from the specs disappears. The replacement runs untracked, so it creates no undo entry.

## SCENE-RECONCILE-02 — Replacing a node changes its stacking position

**Severity** Medium  
**Location** `packages/core/src/core/scene/reconcileSpecs.ts:120`

**Behavior.** If the supplied roots are `[a, b]`, changing only `a.pickable` can leave the roots in `[b, a]` order, changing which overlapping node paints and picks on top.

**Evidence.** Reconciliation removes and re-adds `a` through `scene.add(spec)`, which appends when the spec omits `index`. `reorderToSpecs` skips the parent because its previous and next spec ID lists are identical, leaving the replacement in its new slot.

## SCENE-PLIES-01 — A shared override entry couples independent node stacks

**Severity** Medium  
**Location** `packages/core/src/core/scene/plyStacks.ts:31`

**Behavior.** An override entry shared across two nodes can appear below an older writer on the second node, even when it is newly installed there. Clearing it on one node can also erase the ordering information needed by the other.

**Evidence.** `claims` is keyed only by entry reference. `claim` on a second node reuses the first node’s timestamp when inserting into that node’s stack. `release` deletes the same timestamp before checking whether the entry is installed on the requested node. The API’s ordering and cleanup rules are per node.

## SCENE-RECORDER-01 — A caught untracked rollback leaves stale ops in the enclosing undo entry

**Severity** High  
**Location** `packages/core/src/core/scene/recorder.ts:209`

**Behavior.** Inside `scene.batch`, a caller can catch a failed `scene.untracked` edit and let the batch complete. Undo can then revert edits the failed operation already rolled back.

**Evidence.** A joined op that changes only external state is applied and appended to `into.ops` and `into.outer`. If an enclosing untracked callback subsequently throws, `untracked` rolls back through the kit-op log, which holds neither the external op nor the batch’s collection bookkeeping. When the outer callback catches the error, the batch can still record the external op. This also leaves the external change applied after the untracked edit failed.

## SCENE-FEED-01 — A pose commit beneath an override leaves the renderer’s stored pose stale

**Severity** Medium  
**Location** `packages/core/src/core/scene/poseFeed.ts:51`

**Behavior.** While an override holds the shown pose steady, committing a new document pose can leave a feed-driven renderer drawing the document pose from before the commit.

**Evidence.** The feed exposes both the effective pose and `node.pose`, but its snapshot and comparison track only the effective pose, data and layer. A pose write can therefore reach `touched` without producing a `changed` entry. The 3D lab copies `entry.node.pose` into a retained draw record and refreshes that record from feed deltas.

## SCENE-REMOVALS-01 — A reused pose buffer can move an exit animation’s starting point

**Severity** Medium  
**Location** `packages/core/src/core/scene/poseRemovals.ts:76`

**Behavior.** If a writer reuses an in-place override pose buffer after removing its node in a batch, the exit animation can start at the buffer’s new coordinates instead of the node’s last displayed position.

**Evidence.** `seeOff` retains `s.pose` by reference. Removing the node clears its override from the scene, while the writer still owns and can mutate the buffer. The report is delivered after the batch settles, and `departures.ts` uses the retained pose as the exit animation’s starting point.

## SCENE-POSE-WRITES-01 — Coalesced history reports the wrong starting pose

**Severity** Medium  
**Location** `packages/core/src/core/scene/poseWrites.ts:168`

**Behavior.** If pose edits `A → B` and `B → C` coalesce, undo restores `A` but reports `B → A`. Redo restores `C` but reports `B → C`. A listener using the reported `from` can start an animation at the intermediate pose.

**Evidence.** Coalescing keeps the first op as the undo base and the latest op as the redo forward half. The reporting wrappers source `from` from those historical payloads. The scene applies the appropriate destination, but the wrappers never read the stored pose immediately before replay. `poseTransition.ts` uses `w.from` to start transitions that are not already in flight.

## Files read

- `packages/core/src/core/scene/poseHold.ts`
- `packages/core/src/core/scene/reconcileSpecs.ts`
- `packages/core/src/core/scene/poseOverrides.ts`
- `packages/core/src/core/scene/plyStacks.ts`
- `packages/core/src/core/scene/renderOrder.ts`
- `packages/core/src/core/scene/recorder.ts`
- `packages/core/src/core/scene/posePlies.ts`
- `packages/core/src/core/scene/poseFeed.ts`
- `packages/core/src/core/scene/poseRemovals.ts`
- `packages/core/src/core/scene/poseSnapshot.ts`
- `packages/core/src/core/scene/poseOverrideTypes.ts`
- `packages/core/src/core/scene/poseWrites.ts`
- `packages/core/src/core/scene/registeredOp.ts`

<!-- done: 7 findings, files read: 13 -->
