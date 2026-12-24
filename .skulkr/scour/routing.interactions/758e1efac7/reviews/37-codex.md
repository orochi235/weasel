## Physical numpad bindings are flagged as browser tab shortcuts
- where: packages/routing/src/interactions/browserReservedKeys.ts:99 (codeKey)
- scenario: A Windows key spec uses key "End", code "Numpad1", and Ctrl to bind a keypad shortcut. The checker maps Numpad1 to "1" and flags Ctrl+1 tab selection, which uses the main digit row. The keypad binding should pass this check.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numpad codes conflated with main-row digit codes
- confidence: likely

## Control edits can commit where the mouse returned after a missed release
- where: packages/routing/src/interactions/controlDrag/editRun.ts:42 (editRun)
- scenario: Drag a Slider thumb, release outside the window without delivering pointerup, and bring the mouse back over a different value. The control action supplies the returning move as the release and editRun calls place on it. The edit should commit its last preview because the actual release position is unknown.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/controlDrag/controlDrag.ts
- size: function
- cause: missed-release reason discarded by edit adapter
- confidence: sure

## Removing capture-free drag origins can leave detached drags running
- where: packages/routing/src/interactions/pointerSession/pointerSession.ts:189 (onMove)
- scenario: A threshold drag uses captureAt "threshold", and its row or container disappears before threshold without unmounting the component that owns the drag. No capture was taken, so no lostpointercapture event will report the removal. Subsequent document moves can activate the detached drag and pointerup can commit it. The session should cancel when its origin disappears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: origin connectivity checked only on lostpointercapture
- confidence: sure

## Release click suppression can suppress an unrelated pointer's click
- where: packages/routing/src/interactions/pointerSession/swallowClick.ts:32 (swallowNextClick)
- scenario: Two fingers are already down on a reorder list. The first release ends a drag and arms suppression but generates no click. The second finger lifts over a list control within 500 ms. Its pointerdown already happened, so the click is stopped even though it belongs to another pointer that did not drag.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: suppression keyed only to the target and next click
- confidence: sure

## A sweep can skip a normal item grazed between samples
- where: packages/routing/src/interactions/sweep/sweep.ts:139 (sweepDriver)
- scenario: A fast diagonal sweep clips a corner of a 24px toggle between two samples spaced 4px apart. Both samples miss that toggle even though the trajectory crosses it, so enter never fires. The advertised crossing behavior should include the toggle.
- evidence: read
- severity: low
- fix:
- size: design
- cause: point sampling cannot guarantee segment intersections
- confidence: sure

## Holding Escape can cancel multiple concurrent drags on one press
- where: packages/routing/src/interactions/pointerSession/escapeTakers.ts:23 (offerEscape)
- scenario: Start two drags with two pointers and hold Escape. The initial keydown cancels the newer drag, then a repeating keydown cancels the older one without a second physical press. The promised one-drag-per-press behavior should leave the older drag running.
- evidence: read
- severity: low
- fix:
- size: line
- cause: key auto-repeat treated as another press
- confidence: sure

## A throwing move callback on release leaves the carry surface open
- where: packages/routing/src/interactions/carry/carry.ts:164 (startCarry)
- scenario: A surface enters and shows its drop preview. On pointerup over the same surface, step sends a final move and the surface throws while updating the preview. The source hears onEnd, but the surface hears neither drop nor leave, so its preview or ongoing action can remain after the pointer session was torn down.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release cleanup covers the source callback alone
- confidence: sure

## Sticky handle coordinates drift when body overflow is propagated to the viewport
- where: packages/routing/src/interactions/handleDrag/handleDrag.ts:88 (scrollersOf)
- scenario: In standards mode, leave html overflow visible and set body overflow-y to auto, so that overflow is applied to the viewport. Drag a handle inside a top-sticky header and scroll after the header sticks. The code assigns the sticky correction to body and then adds the page scroll from html separately. The header stays visually fixed, but the reported local pointer position advances with the page scroll.
- evidence: read
- severity: low
- fix:
- size: function
- cause: propagated body overflow treated as independent scroller
- confidence: likely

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

<!-- done: 8 findings, files read: 21 -->
