## An edit commits coordinates from after a missed release
- where: packages/routing/src/interactions/controlDrag/editRun.ts:46 (editRun)
- scenario: Drag a Slider thumb to 40%, release it outside the document without a delivered pointerup, then move back into the document at 80%. The control reports a missed ending, but editRun calls the release placement logic with the returning pointer and can commit 80%. It should commit the last held preview at 40%, since the returning point gives no release position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missed and observed releases share placement logic
- confidence: sure

## A carry's final move can invalidate the target that still receives the drop
- where: packages/routing/src/interactions/carry/carry.ts:164 (startCarry)
- scenario: Release while over a registered target whose move callback synchronously hides its element or opens an overlay covering it. The release calls step, which sends move, then drops on the saved target because its registration still exists. The drop should go to the surface under the release point after that move callback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cached destination survives a callback that changes hit testing
- confidence: sure

## A carry destination can miss teardown when its final move throws
- where: packages/routing/src/interactions/carry/carry.ts:164 (startCarry)
- scenario: A surface has received enter and installed a preview. Its move handler throws while processing the release, as exercised in carry.test.ts. The finally block notifies the source, but the surface receives neither drop nor leave, and the already-inactive pointer session cannot cancel it. A destination that opened a preview should get a terminal notification even on this error path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release error cleanup only notifies the source
- confidence: sure

## A throwing drag cancel lets the same Escape close its enclosing dialog
- where: packages/routing/src/interactions/pointerSession/escapeTakers.ts:23 (offerEscape)
- scenario: A carry inside a dialog has an active target whose leave handler throws, a failure case already exercised by carry.test.ts. Press Escape. The pointer session closes and its cancel callback throws through the taker before the Escape listener stops propagation or prevents default. A dialog or another key listener can then react to the same Escape that already canceled the carry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: event consumption runs only after the cancel callback returns
- confidence: sure

## A sticky handle drifts when the body supplies viewport scrolling
- where: packages/routing/src/interactions/handleDrag/handleDrag.ts:90 (scrollersOf)
- scenario: In a standards-mode document with the default visible overflow on html and overflow-y auto on body, drag a handle in a top-stuck toolbar while the page scrolls. Body's overflow is propagated to the viewport. The code ends the sticky chain at body, then separately counts the document element's scroll as motion. The reported local point changes by the page scroll even though the stuck toolbar stays in the same client position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: propagated body overflow is treated as an independent scroll container
- confidence: likely

## A dispatcher sweep paints across the gap after an unseen release
- where: packages/routing/src/interactions/sweep/sweep.ts:216 (createSweepAction)
- scenario: Start a sweep through createSweepAction, release outside the document, then return with no button held over another item. The dispatcher ends the open gesture at that returning move and the action travels to end.world, entering every sampled item in the gap. The control sweep already commits at the last held point in this sequence, as ruled in docs/unruled.md on December 22.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/gestures/src/recognizer/pointerRecognizer.ts
- size: design
- cause: the action's release context loses the missed-release distinction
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

<!-- done: 6 findings, files read: 21 -->
