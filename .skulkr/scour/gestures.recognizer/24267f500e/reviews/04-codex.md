## Movement while the surface is unmappable can leave a drag classified as a click
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:274 (move)
- scenario: Press on a mapped surface, flatten its transform during the press, then move far past the drag threshold before releasing. The early return skips travel tracking and hold cancellation, so a pending hold can fire or the release can click. Suppressing unmappable move events should still account for actual movement in client pixels. This sequence includes a move across the threshold before release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mapping failure skips client-space state updates
- confidence: sure

## Reset from a press handler leaves a long-press timer behind
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:260 (press)
- scenario: A standalone host handles a touch pointerdown by closing its surface and calling reset on the recognizer. Reset clears the press. When the handler returns, press has no check that its record is still current. If the handler synchronously installs another touch press after reset, held.size is one and the outer call arms a timer on the removed press, replacing the new touch's valid hold.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stale press record after sink callback
- confidence: sure

## Ending hold feedback can make an expired timer fire on a replacement press
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:265 (press)
- scenario: A host's holdChanged(null) callback resets the recognizer and starts a new touch under the same pointer ID, for example when switching surfaces and replaying the currently held pointer. The previous timer has already entered its callback. After notifying the observer it looks up the ID anew and immediately dispatches longpress for the replacement, which has just begun its own wait.
- evidence: read
- severity: low
- fix: packages/gestures/src/recognizer/longPressHold.ts
- size: function
- cause: timer resolves a pointer ID after notifying observers
- confidence: sure

## Double-click recognition accepts a release earlier than the remembered click
- where: packages/gestures/src/recognizer/click.ts:51 (composeClick)
- scenario: A host uses the documented optional timeStamp and omits it for a release processed after a long task. That click is remembered at handling time. A second queued release at the same location carries its event timestamp, which predates the first release's handling time. Even if the physical releases were a second apart, their computed interval is negative and passes the double-click limit.
- evidence: read
- severity: low
- fix: packages/gestures/src/recognizer/pointerRecognizer.ts
- size: line
- cause: elapsed-time check has no lower bound
- confidence: sure

## Files read

packages/gestures/src/index.ts
packages/gestures/src/longPress/pressRing.ts
packages/gestures/src/longPress/pressState.ts
packages/gestures/src/pbt.fixture.ts
packages/gestures/src/recognizer/click.ts
packages/gestures/src/recognizer/longPressHold.ts
packages/gestures/src/recognizer/multiTouch.ts
packages/gestures/src/recognizer/pointerRecognizer.ts

<!-- done: 4 findings, files read: 8 -->
