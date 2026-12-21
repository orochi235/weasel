## Oversized selections jump to the minimum edge instead of holding that axis
- where: packages/editing/src/actions/move/behaviors/clampMove.ts:15 (clampAxis)
- scenario: A selected rectangle spans x=20 through x=140 inside clamp bounds spanning x=0 through x=100. Drag it vertically with zero horizontal translation. The upper check sets dx to -40 and the lower check overwrites it with -20, jumping the rectangle left. The documented oversized-span behavior holds x at its starting value.
- evidence: read
- severity: medium
- size: line
- cause: missing oversized-span guard
- confidence: sure

## A failed move before the layout pass can leave an earlier drop armed
- where: packages/editing/src/actions/move/action.ts:64 (show)
- scenario: A move over a layout container resolves a slot. On the next move outside the container, a binding behavior throws before layoutDrop.onMove can clear its cached pass. Release at that second point. Since show already saved the second context as tried, onEnd skips resampling and commits the earlier slot. A failed frame must withdraw the earlier drop, as move.layoutThrow.test.ts requires when the throw occurs inside the layout strategy itself.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/behaviors/layoutDrop.ts
- size: function
- cause: layout invalidation depends on reaching its onMove
- confidence: sure

## A layout slot can open in the preview and never receive the drop
- where: packages/editing/src/actions/move/behaviors/layoutDrop.ts:66 (layoutDrop.onEnd)
- scenario: Clamp a rectangle at the right edge of its allowed bounds, then drag farther right over a layout container. With no vertical movement the clamp gives zero translation, while runDropPass still probes at the pointer and can reserve a slot and reflow the siblings. Releasing discards the accepted slot before layoutDropOps runs, even though placing the rectangle there would change its parent and pose.
- evidence: read
- severity: medium
- size: function
- cause: shaped zero delta treated as absence of an engaged drag
- confidence: sure

## Slotted envelopes lose their children's world positions when entering a transformed frame
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:198 (plantOps)
- scenario: Give a union-of-children envelope its own snap slot and drop it into a group rotated 90 degrees. The slotted branch rebases the envelope's pose and reparents it, but emits no rebased child poses. The generic landedDescendantOps pass only adds a translation calculated between the old and new stored origins. The envelope's children share its parent frame and therefore rotate around the new group's origin or land away from their shown positions. Each child should be rebased into the destination frame, as clone placement and the unslotted branch already do.
- evidence: read
- severity: medium
- size: function
- cause: slotted branch omits descendant frame conversion
- confidence: sure

## A second snap behavior can bypass its own dwell and take the first behavior's placement
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:169 (released)
- scenario: Put two snapToContainer behaviors on one binding. At release, the first is still waiting on a dwell in bin A and the second instant-snapped into bin B. The first clears its pending timer and takes the second behavior's shared ctx.snap, so its onEnd wins and uses its own findTarget for the secondary dragged roots and its own labels. The behavior that resolved bin B should supply its own slots and commit.
- evidence: read
- severity: medium
- size: function
- cause: foreign snap accepted as the behavior's own dwell result
- confidence: sure

## A clamped drag shows drop refusals that the release ignores
- where: packages/editing/src/actions/move/behaviors/pageDrop.ts:44 (pageDrop.onEnd)
- where: packages/editing/src/actions/move/behaviors/reparentOnDrop.ts:35 (reparentOnDrop.onEnd)
- scenario: Drag an item already at a clamp boundary straight outward, over a page or group whose canDropInto returns a reason. The move behaviors paint the refusal with a clamped delta of zero. On release both skip their drop check, so the operation defers instead of answering with the refusal. In a paged scene this also means a page or group willing to accept the item is never considered for a parent change when the pointer crosses into it but the shaped delta is zero.
- evidence: read
- severity: low
- size: function
- cause: release gates pointer admission on translated distance
- confidence: likely

## Snap placement can override a clamp even when the clamp runs last
- where: packages/editing/src/actions/move/behaviors/clampMove.ts:65 (clampMove)
- scenario: Configure snapToContainer with a slot at x=150, then clampMove with a right edge at x=100. Once the slot snaps, the clamp corrects the group translation. The move frame still gives the snap's explicit pose priority over that translation, and snapToContainer commits the explicit slot. The node is shown and lands outside the bounds despite the documented last-behavior ordering.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/frame.ts, packages/editing/src/actions/move/behaviors/snapToContainer.ts
- size: design
- cause: clamp only constrains translation while explicit poses bypass it
- confidence: sure

## A snapped destination removed before release remains eligible for placement
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:166 (released)
- scenario: Dwell over a live destination, then delete that destination through a separate scene edit without moving the pointer. The move action does not resample an unchanged release. released checks the cached parent's ancestry but never checks that the parent still exists, so placement attempts to reparent into a deleted node instead of withdrawing the snap and letting the normal release policy decide.
- evidence: read
- severity: medium
- size: function
- cause: cached target ancestry checked without checking target existence
- confidence: sure

## Files read

packages/editing/src/actions/move/action.ts
packages/editing/src/actions/move/behaviors/clampMove.ts
packages/editing/src/actions/move/behaviors/index.ts
packages/editing/src/actions/move/behaviors/layoutDrop.ts
packages/editing/src/actions/move/behaviors/pageDrop.ts
packages/editing/src/actions/move/behaviors/reparentOnDrop.ts
packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts
packages/editing/src/actions/move/behaviors/snapToContainer.ts

<!-- done: 8 findings, files read: 8 -->
