## Unmappable moves leave the held pointer's client position stale
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:273 (move)
- scenario: Start a two-finger tap, flatten the world mapping, move one finger beyond the tap radius and back, then restore the mapping and lift promptly. The excursion is never recorded and the episode emits a tap. During the excursion positionOf also reports an old client position. Client tracking should run even when the move cannot dispatch a world event.
- evidence: read
- severity: medium
- size: function
- cause: world mapping gates client-space state updates
- confidence: sure

## Multitouch tap duration uses the setting at release
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:305 (release)
- scenario: With a 500 ms hold setting, land two fingers, change the live setting to 200 ms, and lift at 300 ms without moving. The episode no longer taps even though the documented setting is read at press and the first finger's hold used 500 ms.
- evidence: read
- severity: low
- fix: packages/gestures/src/recognizer/multiTouch.ts
- size: design
- cause: release resamples the press-time threshold
- confidence: sure

## A hand can stay inert after its centroid starts mapping again
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:289 (move)
- scenario: Land the second finger while toSurface returns null. The recognizer takes both presses for multitouch but dispatches no geometry. Restore the mapping and move either finger. Since no gesture was opened, multiTouchInFlight is false and the recognizer never offers the two-finger gesture, even though the hand now maps. The first mappable geometry should still be offered.
- evidence: read
- severity: medium
- size: design
- cause: pending start and declined start share the same state
- confidence: sure

## A hold can fire on a replacement press with the same pointer ID
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:265 (press)
- scenario: A holdChanged observer handling the timer's null notification cancels the old touch and synchronously feeds a replacement press with the same ID, as a host handing off input can do through the public API. The timer then looks the ID up again and dispatches a long-press for the replacement, which has just started its own timer. The expired timer should only act on the press that armed it.
- evidence: read
- severity: low
- size: line
- cause: timer resolves press by reusable ID after observer notification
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
