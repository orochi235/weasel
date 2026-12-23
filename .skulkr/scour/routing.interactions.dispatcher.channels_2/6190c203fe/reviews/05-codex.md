## A pinch that starts away from the dispatcher applies the movement it already missed
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:120 (onGestureChange)
- scenario: A Safari pinch starts outside a surface and its first change that reaches the surface has a cumulative scale of 1.5. The channel dispatches a 1.5× step against its default baseline of 1, applying movement that occurred before the surface heard the stream. The first sample should establish a baseline when there is no preceding sample for that stream. If this is a later stream whose start and predecessor's end both missed the surface, it can also divide by the predecessor's last scale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing stream baseline treated as unit scale
- confidence: likely

## A halted pinch still blocks another surface after it has expired
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:139 (onGestureChange)
- scenario: A surface claims a Safari pinch, the window blurs, and the gesture end never arrives. After 250 ms without a change, wheel handling considers the pinch over. A later gesture that starts outside a second surface and sends its changes over that surface still cannot dispatch there. The document owner check sees the expired owner's function and returns without checking its liveness.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ownership check ignores expiration
- confidence: sure

## A button loses its native click when travel opens no drag
- where: packages/routing/src/interactions/dispatcher/channels/pressClaims.ts:25 (moved)
- scenario: A surface uses `controls: 'take'` and the default `presses: 'all'`, with a drag binding limited to some of its buttons or disabled by the current mode. Press an ordinary button, move five pixels while remaining inside it, then release. The channel captures to the surface before the recognizer tries to open a drag. When no drag takes the press, the captured release can still retarget the browser's click to the surface, so the button loses its activation. Capture should follow an accepted drag for a control press.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: function
- cause: capture based on travel alone
- confidence: sure

## The page-only modal check counts a forwarded dialog as content outside itself
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:37 (hiddenOutside)
- scenario: A page keyboard or paste dispatcher has no canvas. Focus is in an ARIA dialog without explicit aria-modal, forwarded through two open-shadow slots. The surrounding page is aria-hidden. When the walk reaches the inner slot, the outer slot's flattened assignments contain the dialog instead of the inner slot. The dialog is treated as a visible sibling, so this modal check lets the page dispatcher handle the input.
- evidence: read
- severity: low
- fix:
- size: line
- cause: flattened siblings compared with an unflattened child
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
