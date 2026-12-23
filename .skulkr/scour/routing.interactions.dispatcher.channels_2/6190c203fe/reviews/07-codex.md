## A held over key stays in the drag's original view when the pointer crosses a view boundary
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:69 (followPointer)
- scenario: Hold a key with an over binding in view A, begin a drag there, and move the still-pressed pointer into view B. The cross handler calls routeAt with the pressed pointer ID, so the view resolver returns its pinned drag view A. The over binding stays active in A and never starts in B while the pointer is there. The hover-following key should use the view under the pointer while the drag keeps its own pin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hover routing uses the press pin
- confidence: sure

## A native XHTML modal dialog leaves background canvas shortcuts active
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:59 (inModalOver)
- scenario: In an XHTML host, showModal() opens a lowercase dialog element containing a focused button. Its tagName is lowercase, so without an explicit ARIA role the modal walk skips it. A background canvas holding keys can still take a shortcut from the button. The native modal should block the background canvas as it does in an HTML host.
- evidence: read
- severity: low
- fix:
- size: line
- cause: HTML-only tagName casing assumption
- confidence: sure

## A direction-only WebKit pinch binding leaves native page zoom enabled
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:112 (onGestureStart)
- scenario: Configure the supported pinch direction 'out' without a wildcard pinch binding, then pinch outward in Safari. The start is probed at scale 1, which cannot match 'out', so the channel leaves the start unprevented and Safari begins its page zoom. The first outward change can also run the bound action. The matched gesture should drive the bound action without also starting browser zoom.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: gesture ownership requires a direction before the browser supplies one
- confidence: likely

## An interactive live region can make a nonmodal dialog look modal to the page dispatcher
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:39 (hiddenOutside)
- scenario: A page-level dispatcher has no canvas. An ordinary ARIA dialog has focus, a hidden sibling is present, and another visible sibling is an aria-live notification container with a dismiss button. The walk ignores the whole live region, counts the hidden sibling, and concludes the page outside the dialog is hidden from interaction. The visible notification control is still interactive, so that layout should not establish modality or block page shortcuts and paste from the dialog.
- evidence: read
- severity: low
- fix:
- size: function
- cause: live region exemption ignores interactive descendants
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/channels/listeners.ts
packages/routing/src/interactions/dispatcher/channels/modal.ts
packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts
packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts
packages/routing/src/interactions/dispatcher/channels/overKeys.ts
packages/routing/src/interactions/dispatcher/channels/paste.ts
packages/routing/src/interactions/dispatcher/channels/pointer.ts
packages/routing/src/interactions/dispatcher/channels/pressClaims.ts
packages/routing/src/interactions/dispatcher/channels/touchView.ts
packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
packages/routing/src/interactions/dispatcher/channels/wheel.ts

<!-- done: 4 findings, files read: 11 -->
