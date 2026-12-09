## The recognizer model predicts a click for a release far from the press
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:173 (release)
- scenario: With the default 4 px threshold, press at (0, 0) and release at (50, 0) without a delivered move. The fixture predicts a click and updates double-click memory because the press is buffered. The release coordinate already proves travel past the drag threshold, so the model should predict no click. The stateful test supplies the last move position as the release position, while the separate arbitrary-release test checks only translation invariance, letting the recognizer's same behavior pass.
- evidence: read
- severity: medium
- fix: packages/gestures/src/recognizer/pointerRecognizer.ts, packages/gestures/src/recognizer/pointerRecognizer.pbt.test.ts
- size: function
- cause: release displacement omitted from the threshold decision
- confidence: sure

## A replacement finger is compared with the departed finger's position
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:110 (press)
- scenario: Start a three-finger tap, lift one finger without dropping below two, then put a new finger down more than 8 px away with the pointer ID the host just freed. The model keeps that ID's old join point, so lifting the stationary replacement marks the episode as moved. It should measure the replacement from its own join point. The recognizer's episode helper makes the same prediction because neither implementation retires the departing ID while the episode continues.
- evidence: read
- severity: low
- fix: packages/gestures/src/recognizer/multiTouch.ts, packages/gestures/src/recognizer/pointerRecognizer.ts
- size: function
- cause: episode positions keyed by pointer ID across separate contacts
- confidence: sure

## Slotted controls are skipped when deciding who owns a press
- where: packages/gestures/src/ui/controlTarget.ts:15 (composedParentOf)
- scenario: Put a custom element inside a dispatcher surface and give it a shadow tree containing `<button><slot></slot></button>`. Press a light-DOM span assigned to that slot. The event path includes the button, but the function walks from the span straight to its light-DOM parent and misses the button. The dispatcher can take the press and capture the pointer instead of leaving activation to the button.
- evidence: read
- severity: medium
- size: line
- cause: composed ancestry ignores assignedSlot
- confidence: sure

## Associated labels let the dispatcher take a checkbox press
- where: packages/gestures/src/ui/controlTarget.ts:4 (CONTROL_SELECTOR)
- scenario: Place `<label for="visible">Visible</label><input id="visible" type="checkbox">` inside a surface that leaves controls alone. Press the label text. Walking from the label never reaches its associated input, so the dispatcher can capture the pointer, retargeting the click and preventing the label from toggling the checkbox. A label with an associated control needs the same press protection as the control.
- evidence: read
- severity: medium
- size: function
- cause: association checked only through ancestors
- confidence: sure

## Omitting a client dimension produces a zero scale
- where: packages/gestures/src/ui/clientScale.ts:24 (clientScaleOf)
- scenario: Pass a 200 px-wide, 100 px-tall element and the permitted precomputed rect `{ width: 200 }`. The function substitutes zero for the absent height, returns a y scale of zero, and a client-to-layout division yields infinity or NaN. It should recover the missing dimension from the element or use a neutral scale when the dimension is unavailable.
- evidence: read
- severity: low
- size: line
- cause: missing client dimension treated as measured zero
- confidence: sure

## A themed portal host outside a shadow root is skipped
- where: packages/gestures/src/ui/fixedSeat.ts:17 (nearestPortalHost)
- scenario: Start dragging from a button inside a web component's shadow root, with the component inside a themed wrapper and no marked element in the shadow tree. The lookup stops at the root, falls back to the body, and the drag ghost loses the wrapper's theme. The themed wrapper is the nearest eligible host in the rendered ancestry.
- evidence: read
- severity: medium
- size: function
- cause: closest stops at the shadow boundary
- confidence: sure

## A fixed ghost mounted inside a shadow root misses its transformed containing block
- where: packages/gestures/src/ui/fixedSeat.ts:70 (fixedSeat)
- scenario: Mark a div inside a shadow root as the portal host and apply `transform: translateX(100px)` to the shadow host. The ghost mounts inside the marked div, but the loop stops at the shadow root and returns the viewport origin. The browser positions the fixed ghost relative to the transformed host, so it appears 100 px away from the pointer.
- evidence: read
- severity: medium
- size: function
- cause: parentElement walk stops at the shadow boundary
- confidence: sure

## A size query container is mistaken for a fixed containing block
- where: packages/gestures/src/ui/fixedSeat.ts:42 (containsFixed)
- scenario: Put a themed portal host inside an ancestor whose only relevant CSS is `container-type: inline-size` and whose left edge is 150 px from the viewport. In browsers where size query containers apply size and style containment without layout containment, the ghost is viewport-fixed, but fixedSeat subtracts 150 px from its requested position. The existing test stubs the computed value and assumes it establishes a fixed containing block.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/fixedSeat.test.ts
- size: line
- cause: size-query containment treated as layout containment
- confidence: likely

## A reflected containing block puts fixed ghosts on the wrong side of the pointer
- where: packages/gestures/src/ui/fixedSeat.ts:75 (fixedSeat)
- scenario: Give a 200 px-wide portal host `transform: scaleX(-1)` and place it from client x=100 to x=300. Its borderless fixed child at local left 0 appears at client x=300, and increasing local left moves it left on screen. The helper reports origin x=100 and scale x=1, so the normal placement formula puts the ghost at client x=280 when asked to put it at x=120.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/clientScale.ts
- size: design
- cause: bounding-box dimensions lose axis direction
- confidence: sure

## A tracker keeps a held pointer after its last reader releases
- where: packages/gestures/src/ui/heldPointers.ts:116 (release)
- scenario: Press on the element, release the only reader, and then release the physical pointer. The returned handle keeps reporting count 1 and has(pointerId) true indefinitely, because the detach removes every way to clear the map. A new reader starts empty while the old handle retains the stale press. Final teardown should clear the held state that the old accessors can still read.
- evidence: read
- severity: low
- size: line
- cause: teardown detaches listeners without clearing held pointers
- confidence: sure

## A tracked element moved to another document never sees its pointer releases
- where: packages/gestures/src/ui/heldPointers.ts:29 (attach)
- scenario: With a reader active, reparent its element into a same-origin iframe. A new press still reaches the listener on the element, but its release and subsequent zero-button moves bubble through the iframe document. The tracker listens for them only in the original document and reports the pointer as held after it is up.
- evidence: read
- severity: low
- size: function
- cause: release listeners stay bound to the initial ownerDocument
- confidence: sure

## A transformed display-contents wrapper masks the actual fixed containing block
- where: packages/gestures/src/ui/fixedSeat.ts:32 (containsFixed)
- scenario: Put the portal host inside a `display: contents; transform: translateX(10px)` wrapper inside an ordinary block translated 100 px. The wrapper has a computed transform but generates no box, so the browser uses the outer translated block. The helper stops at the wrapper and uses its empty client rect, leaving the ghost offset from the pointer.
- evidence: read
- severity: low
- size: line
- cause: computed styles checked on an element that generates no box
- confidence: sure

## XHTML inputs fail the input element check
- where: packages/gestures/src/ui/domNode.ts:14 (isInputElement)
- scenario: Use a range input in a document served as `application/xhtml+xml`. The browser creates an HTMLInputElement whose tagName is lowercase `input`. The guard returns false, so the range-input navigation check in keyOwner never reserves arrow keys for it and a page shortcut can consume them.
- evidence: read
- severity: low
- size: line
- cause: tagName comparison assumes HTML document casing
- confidence: sure

## Files read

packages/gestures/src/recognizer/pressFacts.ts
packages/gestures/src/recognizer/recognizerModel.fixture.ts
packages/gestures/src/recognizer/samples.ts
packages/gestures/src/recognizer/thresholds.ts
packages/gestures/src/ui/bodyClassification.ts
packages/gestures/src/ui/clientScale.ts
packages/gestures/src/ui/controlTarget.ts
packages/gestures/src/ui/domNode.ts
packages/gestures/src/ui/dragThreshold.ts
packages/gestures/src/ui/fixedSeat.ts
packages/gestures/src/ui/formatShortcut.ts
packages/gestures/src/ui/heldPointers.ts
packages/gestures/src/ui/historyKey.ts
packages/gestures/src/ui/ingestTypes.ts

<!-- done: 13 findings, files read: 14 -->
