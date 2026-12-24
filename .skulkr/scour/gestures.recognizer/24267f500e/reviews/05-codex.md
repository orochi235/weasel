## A pen tap and a mouse click can compose one double click
- where: packages/gestures/src/recognizer/click.ts:51 (composeClick)
- scenario: Tap a canvas object with a pen, then click it with a mouse inside the time and distance limits. The second activation dispatches a double click and can open the object's editor even though each device clicked only once.
- evidence: read
- severity: medium
- fix: packages/gestures/src/recognizer/pointerRecognizer.ts
- size: design
- cause: click history omits the pointer type
- confidence: sure

## The multitouch tap hold limit changes after the fingers land
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:305 (release)
- scenario: Begin a two-finger tap with a 500 ms long-press setting, then change the setting to 200 ms while both fingers are down and lift after 300 ms. The tap is rejected under the new limit even though the option promises to read the hold time at press and the original hold was timed for 500 ms.
- evidence: read
- severity: low
- fix: packages/gestures/src/recognizer/multiTouch.ts
- size: design
- cause: release samples the current hold duration
- confidence: sure

## An unmappable move leaves the pointer's client position stale
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:274 (move)
- scenario: Hold a pointer and flatten the surface's transform, then move the pointer. The documented latest client position from positionOf still returns the earlier position, and a multitouch episode misses any excursion made and reversed while unmappable. Client position and travel remain measurable even when the move cannot dispatch a world event.
- evidence: read
- severity: medium
- size: function
- cause: world mapping gates client-space tracking
- confidence: sure

## A pinch that starts while the surface cannot map never starts after it recovers
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:289 (move)
- scenario: The second finger lands while toSurface returns null, so reportHand emits no opening geometry. Restore the transform and move either finger. The recognizer now has valid geometry but only reports it when the sink already has a gesture of that finger count in flight, so the two fingers must lift or change count before a pinch can start.
- evidence: read
- severity: medium
- size: function
- cause: no retry for an opening sample withheld by mapping
- confidence: sure

## A reset during pointer-down dispatch leaves a long-press timer behind
- where: packages/gestures/src/recognizer/pointerRecognizer.ts:260 (press)
- scenario: A touch pointer-down action closes its surface and its sink synchronously calls reset. When dispatch returns, press still has the removed record and can arm a timer if a new sole pointer was pressed synchronously during the teardown. It checks the map's size instead of checking that the original record is still held, and the stale hold can replace the new pointer's pending hold.
- evidence: read
- severity: low
- size: line
- cause: no record identity check after dispatch
- confidence: sure

## A backwards timestamp qualifies as a double click regardless of elapsed time
- where: packages/gestures/src/recognizer/click.ts:52 (composeClick)
- scenario: On a custom host that queues native input, deliver a click with its timestamp omitted, so it is recorded at handling time, then deliver a second click at the same location whose real event timestamp precedes that handling time. A backlog longer than the double-click window can put the clicks arbitrarily far apart in input time while the negative difference still qualifies. An earlier timestamp cannot establish a second click within the forward window.
- evidence: read
- severity: low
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

<!-- done: 6 findings, files read: 8 -->
