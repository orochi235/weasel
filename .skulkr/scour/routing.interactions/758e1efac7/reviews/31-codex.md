## Firefox's Windows private-window shortcut passes the reserved-chord check
- where: packages/routing/src/interactions/browserReservedKeys.ts:36 (BROWSER_RESERVED_CHORDS)
- scenario: Configure Ctrl+Shift+P in Firefox on Windows. The reserved-chord lookup returns null, although Firefox uses it to open a private window.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing platform shortcut
- confidence: sure

## Composed containment includes unslotted light DOM
- where: packages/routing/src/interactions/elementAt.ts:45 (containsComposed)
- scenario: A custom element has a shadow root without a slot and a light-DOM child. Checking whether the child is inside the host as laid out returns true through Node.contains, even though that child is absent from the flat tree.
- evidence: read
- severity: low
- fix:
- size: function
- cause: DOM containment bypasses the flat tree
- confidence: sure

## An inset-free sticky wrapper hides the sticky ancestor that moves the handle
- where: packages/routing/src/interactions/handleDrag/handleDrag.ts:99 (scrollersOf)
- scenario: A draggable rect sits in a wrapper styled position: sticky with all insets auto, inside a toolbar already stuck at top: 0. Both use the same scrollport. The wrapper takes the only sticky slot and contributes the full scroll delta because it has no insets. Scrolling changes the reported drag coordinates even though the outer toolbar and the rect stayed put.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one sticky element retained per scrollport
- confidence: sure

## Ctrl+Alt+2 on a French AZERTY keyboard is mistaken for AltGr text
- where: packages/routing/src/interactions/keyHelpers.ts:92 (typedWithAltGraph)
- scenario: On the Windows Firefox path where Ctrl+Alt reports AltGraph, a French AZERTY number-row shortcut can report key 'é' and code 'Digit2' for a plain Ctrl+Alt press. The helper compares é against the US-layout digit 2 and classifies the chord as typing. Shortcut capture strips the chord modifiers, and editable-target dispatch treats the press as text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unknown layout keys assumed to produce AltGr text
- confidence: likely

## A carry can enter a destination unregistered by the previous surface's leave callback
- where: packages/routing/src/interactions/carry/carry.ts:132 (step)
- scenario: Move a carry from surface A to B. A's leave handler closes the UI that registered B and unregisters it synchronously. The destination was saved before leave, so B still receives enter after it is removed. B cannot receive the corresponding leave or drop because both paths check registration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destination retained across a callback that can invalidate it
- confidence: sure

## A pointer session survives adoption of its origin into another document
- where: packages/routing/src/interactions/pointerSession/pointerSession.ts:210 (onLostCapture)
- scenario: Adopt a still-dragged element into a same-origin iframe and connect it there before the old document handles lostpointercapture. The origin is connected, so the session stays active even though its pointer listeners still belong to the old document. A release in the iframe is missed and the old session can remain registered until another recovery event.
- evidence: read
- severity: low
- fix:
- size: line
- cause: connection tested without document identity
- confidence: likely

## Click suppression can eat a keyboard click whose press predates the release
- where: packages/routing/src/interactions/pointerSession/swallowClick.ts:32 (swallowNextClick)
- scenario: Hold Space on a focused button inside the suppression target while releasing a drag that raises no click, then release Space within 500 ms. A button can activate on keyup, so no intervening keydown disarms the capture listener and the keyboard activation is swallowed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: disarming tracks new keydowns rather than click origin
- confidence: sure

## A sweep can skip an item crossed between samples
- where: packages/routing/src/interactions/sweep/sweep.ts:152 (travel)
- scenario: A fast move skims diagonally through a corner of a normal-sized grid cell, spending less than four CSS pixels inside it. If successive samples fall just outside the cell on either side, the sweep misses its enter callback even though the drag crossed it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed-distance point samples used for path crossings
- confidence: sure

## A threshold drag still reports itself as dragging after teardown
- where: packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts:97 (startThresholdDrag)
- scenario: Cross the threshold, then cancel or release the pointer. A caller retaining the handle gets true from isDragging and can keep its UI in the dragging state after all listeners are gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: historical activation flag exposed as live state
- confidence: sure

## Files read

packages/routing/src/interactions/browserReservedKeys.ts
packages/routing/src/interactions/carry/carry.ts
packages/routing/src/interactions/carry/index.ts
packages/routing/src/interactions/elementAt.ts
packages/routing/src/interactions/handleDrag/handleDrag.ts
packages/routing/src/interactions/keyHelpers.ts
packages/routing/src/interactions/pointerSession/index.ts
packages/routing/src/interactions/pointerSession/pointerSession.ts
packages/routing/src/interactions/pointerSession/swallowClick.ts
packages/routing/src/interactions/scratchKey.ts
packages/routing/src/interactions/sweep/index.ts
packages/routing/src/interactions/sweep/sweep.ts
packages/routing/src/interactions/thresholdDrag/index.ts
packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts

<!-- done: 9 findings, files read: 14 -->
