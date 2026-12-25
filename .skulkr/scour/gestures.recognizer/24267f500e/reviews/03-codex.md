## Moves with no world mapping leave multitouch positions and tap travel stale
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:274 (move)
- scenario: Two fingers are held when the surface temporarily flattens. One finger moves well past the tap tolerance while the surface is flat, then returns to its starting point before lifting. The unmapped samples never update either the held client position or the episode's movement flag, so the recognizer can report a two-finger tap. Client-space travel should still count even when there is no world-space move to dispatch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world mapping gates client-space bookkeeping
- confidence: sure

## A pinch that starts while its centroid cannot map never starts when mapping returns
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:289 (move)
- scenario: The second finger lands while toSurface returns null, so reportHand never dispatches the two-finger geometry. The surface regains its mapping while both fingers remain down. Each subsequent move requires a two-finger gesture already in flight, so the first usable geometry never reaches a matching pinch binding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: move requires a gesture the initial unmapped sample could not open
- confidence: sure

## A native hold can dispatch after its observer clears the pointer
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:166 (takeHolds)
- scenario: A pen has a pending hold and the host calls takeHold for its native context-menu event. The holdChanged(null) observer synchronously resets the recognizer as its surface closes. takeHolds still fires the saved press after reset, issuing a longpress and potentially a contextmenu on the closed surface. The timer path checks the held map after notifying the same observer.
- evidence: read
- severity: low
- fix:
- size: line
- cause: saved press used after synchronous cancellation notification
- confidence: sure

## A backwards timestamp passes the double-click window regardless of elapsed time
- where: packages/gestures/src/recognizer/click.ts:52 (composeClick)
- scenario: A host feeds a synthetic click without a timestamp, then feeds a queued native click at the same point whose input timestamp predates the synthetic click's handling time by more than the configured window. PointerRecognizer accepts the native timestamp and uses clock time for the synthetic release. The negative difference passes the upper-bound comparison and yields a double click even though the timestamps are farther apart than the configured limit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: signed elapsed time checked against only an upper bound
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
