## A halted WebKit pinch owner can block the surface that took over
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:195 (onGestureChange)
- scenario: An inner surface claims a pinch and is then halted on window blur. Changes over the surrounding surface resume after the old claim times out, and the outer surface takes over. If subsequent changes land on the inner surface again, its stale local claim refreshes its timestamp and marks every change taken before the new owner can hear it. The outer surface should keep receiving the pinch it took over.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: local claim survives reassignment of document ownership
- confidence: sure

## A claimed WebKit gestureend can escape default prevention
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:214 (onPageEnd)
- scenario: Start a pinch the canvas claims on a widget that stops propagation of gestureend, as in the WebKit channel test. Document capture sees the end and clears the claim, but the canvas bubble handler that would prevent the default never runs. The claimed end should be prevented when capture sees it.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: function
- cause: default prevention deferred to optional bubble delivery
- confidence: sure

## A closed multitouch view can start a new finger-count action
- where: packages/routing/src/interactions/dispatcher/channels/touchView.ts:35 (dispatch)
- scenario: Open a two-finger action in a panel, close the panel while its dispatcher still holds that action, then put a third finger down. If the centroid maps, the closed-view path forwards the three-finger opening because the old dispatcher holds a two-finger handle. The dispatcher cancels that handle and can start a matching three-finger action using the currently routed view's context. The closed dispatcher should only receive input needed to service or finish its existing handle.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: closed-view forwarding checks for any touch handle
- confidence: sure

## A key repeat can leave an earlier view's held action stuck
- where: packages/routing/src/interactions/dispatcher/channels/keystroke.ts:41 (pressKeystroke)
- scenario: Hold a repeating key that starts a focus-scoped action in one view. While holding it, click a different canvas to transfer the keys, then move the pointer over a second view of the first canvas. Give that view an over binding for the same key. The original handle survives leaving because it is focus-scoped. Its repeat falls outside that handle's reach, so the second view can start its over action and overwrite the key's release record. Keyup ends only the second action, leaving the first engaged.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/keysDown.ts, packages/routing/src/interactions/dispatcher/channels/overKeys.ts
- size: design
- cause: one release record per physical key across multiple dispatchers
- confidence: sure

## Reattaching listeners after a handled double click can expose its native duplicate
- where: packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts:4 (nativeDoubleClicks)
- scenario: A double-click handler opens an overlay and synchronously changes the canvas's enabled input channels during the second pointerup, with the same canvas still mounted. The hook reattaches its listeners. When the browser sends dblclick after pointerup, the new listener set has no claim and a containing double-click handler that honors defaultPrevented can act again.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/routing/src/interactions/dispatcher/attachInput.ts, packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: design
- cause: native double-click claim scoped to listener attachment
- confidence: likely

## An inner pinch binding that passes can starve the surrounding surface
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:183 (onGestureStart)
- scenario: A nested surface has a direction-independent pinch binding whose immediate action returns 'pass' for the current sample, for example when it cannot zoom farther. The start probe resolves the binding and claims the stream before the action runs. Each change then remains taken even when dispatch reports unhandled, so the surrounding surface's pinch binding never gets the sample the inner action declined. The channel can suppress page zoom while still offering unhandled changes to the surrounding surface.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: predictive match treated as a handled gesture
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/channels/keysDown.ts
packages/routing/src/interactions/dispatcher/channels/keystroke.ts
packages/routing/src/interactions/dispatcher/channels/listeners.ts
packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts
packages/routing/src/interactions/dispatcher/channels/overKeys.ts
packages/routing/src/interactions/dispatcher/channels/paste.ts
packages/routing/src/interactions/dispatcher/channels/pointer.ts
packages/routing/src/interactions/dispatcher/channels/pressClaims.ts
packages/routing/src/interactions/dispatcher/channels/touchView.ts
packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
packages/routing/src/interactions/dispatcher/channels/wheel.ts

<!-- done: 6 findings, files read: 11 -->
