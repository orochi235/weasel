## An older input timestamp qualifies as a second click
- where: packages/gestures/src/recognizer/click.ts:51 (composeClick)
- scenario: A host feeds a release without a timestamp, so its click is recorded at handling time. A queued second release at the same location has a valid sample timestamp earlier than that handling time. The negative interval passes the double-click test even if its magnitude exceeds the whole window. Only an interval from zero up to the configured limit should qualify.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing lower bound on elapsed time
- confidence: sure

## Moves without a world point leave the held client position stale
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:274 (move)
- scenario: Two fingers land on a mappable surface. A transform temporarily flattens the surface, and one finger moves 25 CSS pixels and back before the surface maps again. The early return leaves positionOf reporting the old client point throughout the excursion and skips both travel measurements, so a quick lift can emit a two-finger tap. The latest client position and tap travel remain measurable while world events are suppressed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: client bookkeeping gated on world projection
- confidence: sure

## A pinch whose initial centroid cannot map never starts when it becomes mappable
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:289 (move)
- scenario: A host accepts both finger presses, but toSurface returns null for their initial centroid. The recognizer spends both buffers and emits no opening multitouch event. After the centroid becomes mappable, moves never retry the opening because multiTouchInFlight is false. The first mappable move should have a chance to open the gesture, just as the initial sample does when it maps.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: move path only updates an already-open gesture
- confidence: sure

## Reset during the press callback can leave a long-press timer armed
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:257 (press)
- scenario: A mouse is already held. A touch press calls the sink, whose press binding resets the recognizer and synchronously starts a different pointer press. The original call resumes with held.size equal to one and arms the old touch's timer from its detached record, publishing hold feedback after reset. Only the surviving press should be eligible to arm a timer.
- evidence: read
- severity: low
- fix:
- size: line
- cause: press record used after a synchronous dispatch without checking ownership
- confidence: sure

## The hold timer can fire for a replacement press after notifying the observer
- where: packages/gestures/src/recognizer/longPressHold.ts:58 (createLongPressHold.arm)
- scenario: When a hold expires, holdChanged(null) synchronously cancels that pointer and starts a replacement press with the same ID. The timer then calls fire, which reads the replacement record by ID and dispatches its long-press immediately, before its own timer has elapsed. The expired timer should act only on the press that armed it and should respect cancellation during notification.
- evidence: read
- severity: low
- fix: packages/gestures/src/recognizer/pointerRecognizer.ts
- size: line
- cause: timer callback resolves a reusable pointer ID after notifying the host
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

<!-- done: 5 findings, files read: 8 -->
