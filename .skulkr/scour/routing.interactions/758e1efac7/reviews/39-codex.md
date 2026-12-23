## Control edits commit the pointer's position after an unseen release
- where: packages/routing/src/interactions/controlDrag/editRun.ts:41 (editRun)
- scenario: Drag a Slider thumb, release where the page misses pointerup, and move back over a different value with no button held. The control action ends with why 'missed' and a release made from that later move. editRun ignores why and passes the later position to place, jumping the thumb instead of committing its last held preview.
- evidence: read
- severity: medium
- size: function
- cause: missed release treated as a known endpoint
- confidence: sure

## A release-time carry update can strand the destination's ongoing action
- where: packages/routing/src/interactions/carry/carry.ts:164 (startCarry)
- scenario: An ongoing carry binding is already active on a destination when pointerup lands there. The final step sends a move before drop. If the destination's preview callback throws on that update, the source receives onEnd from finally, but the destination receives neither drop nor leave. The destination carry channel keeps its pinned pointer entry and the session is already closed.
- evidence: read
- severity: low
- size: function
- cause: release cleanup covers the source callback only
- confidence: sure

## A slotted handle misses scrolling inside a closed shadow root
- where: packages/routing/src/interactions/handleDrag/handleDrag.ts:83 (scrollersOf)
- scenario: Render a handle as a light-DOM child assigned to a slot inside a closed web component's scroll container. Start a handle drag and scroll that container before moving or releasing. The handle's assignedSlot is hidden, so flatParentOf jumps to the host and scrollersOf never records the container. The reported local point uses the pre-scroll origin even as the handle moves on screen.
- evidence: read
- severity: low
- size: design
- cause: closed slot omitted from scroll ancestry
- confidence: sure

## Holding Escape can cancel several concurrent drags
- where: packages/routing/src/interactions/pointerSession/escapeTakers.ts:21 (offerEscape)
- scenario: Start two independent pointer sessions, for example with two fingers, and hold Escape. The first keydown cancels the latest drag, then the first auto-repeat keydown cancels the earlier drag. The shared listener ignores the repeat flag despite promising one drag per press.
- evidence: read
- severity: low
- size: line
- cause: auto-repeat treated as another press
- confidence: sure

## Sweep skips items when a fast diagonal crosses a corner
- where: packages/routing/src/interactions/sweep/sweep.ts:139 (sweepDriver)
- scenario: Sweep diagonally across a toggle grid between two pointer samples. The segment can clip less than four CSS pixels of the corner of a full-sized cell, passing through between two interpolated hit tests. That cell never receives enter even though the sweep crossed it.
- evidence: read
- severity: low
- size: design
- cause: fixed point sampling cannot detect all crossings
- confidence: sure

## Files read
packages/routing/src/interactions/browserReservedKeys.ts
packages/routing/src/interactions/carry/carry.ts
packages/routing/src/interactions/carry/index.ts
packages/routing/src/interactions/controlDrag/controlDrag.ts
packages/routing/src/interactions/controlDrag/controlDragInput.ts
packages/routing/src/interactions/controlDrag/editRun.ts
packages/routing/src/interactions/controlDrag/index.ts
packages/routing/src/interactions/controlDrag/useControlDrags.ts
packages/routing/src/interactions/elementAt.ts
packages/routing/src/interactions/handleDrag/handleDrag.ts
packages/routing/src/interactions/keyHelpers.ts
packages/routing/src/interactions/layoutKeys.ts
packages/routing/src/interactions/pointerSession/escapeTakers.ts
packages/routing/src/interactions/pointerSession/index.ts
packages/routing/src/interactions/pointerSession/pointerSession.ts
packages/routing/src/interactions/pointerSession/swallowClick.ts
packages/routing/src/interactions/scratchKey.ts
packages/routing/src/interactions/sweep/index.ts
packages/routing/src/interactions/sweep/sweep.ts
packages/routing/src/interactions/thresholdDrag/index.ts
packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts

<!-- done: 5 findings, files read: 21 -->
