## Over bindings follow a held pointer's press view across a split canvas
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:72 (followPointer)
- scenario: Hold an over-bound key over view A, press the mouse in A, then drag into neighboring view B on the same surface. The pointer-over tracker still calls cross, but routeAt receives the held pointer's id and resolves its pinned press view A. The held key stays engaged in A instead of transferring to B as cross promises.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: function
- cause: hover routing uses the pressed pointer's pin
- confidence: sure

## The macOS Command release workaround ends unrelated holds on Linux
- where: packages/routing/src/interactions/dispatcher/channels/keysDown.ts:61 (keysDown)
- scenario: On a Linux desktop that delivers the Super key to the page as Meta, hold Space for an ongoing offhand tool, press and release Super, and keep Space physically down. The final Meta keyup commits the Space hold and drops its down record. Space should remain engaged until its own keyup, which the platform delivers.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts
- size: function
- cause: platform-specific keyup recovery is unconditional
- confidence: likely

## A closed view's multitouch handle receives another view's context
- where: packages/routing/src/interactions/dispatcher/channels/touchView.ts:35 (touchView)
- scenario: Open a two-finger gesture in a panel whose dispatcher still holds the handle after the panel closes, then move or lift a finger that was pinned to the root. The channel correctly picks the old dispatcher, but the context reports the root's view id. If a replacement panel reused the id and a finger routes there, the centroid is also converted through the replacement panel. The surviving handle should receive facts for its own gesture until it ends.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/inView.ts, packages/routing/src/interactions/dispatcher/dispatchCore.ts, packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: design
- cause: closed-route fallback changes the dispatcher alone
- confidence: sure

## A halted pinch owner can block the surface that took over
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:198 (webkitPinchInput)
- scenario: An inner surface claims a pinch and halts on blur. Enable the outer surface's pinch channel after blur, then let the halt expire and send changes directly to the outer surface until it claims the gesture. When a subsequent change lands inside the inner surface again, that surface still has its local own record, refreshes it, and marks the event taken before the current owner sees it. The new owner should keep stepping the pinch through that change.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: stale local owner consumes events ahead of the current owner
- confidence: sure

## A discarded Safari wheel copy can transfer keyboard ownership
- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:28 (wheelInput)
- scenario: A keyboard-enabled outer workspace wraps a keyboard-enabled inner view with pinch on and wheel off, and the inner view currently holds the keys. Safari sends the ctrl-wheel copy of a pinch claimed by the inner view. Because the outer workspace is the innermost wheel-enabled surface, core.activate gives it the keys before copiesPinch identifies and suppresses the duplicate. The duplicate should leave keyboard ownership where it was.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: wheel activation precedes duplicate suppression
- confidence: sure

## Removing a view can strand its ongoing pointer drag
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:274 (pointerEnding)
- scenario: Start a drag in a removable panel with its own dispatcher, close the panel while leaving the canvas mounted, then release the mouse. The resolver falls back to the root as documented, so the release goes to the root dispatcher, which has no matching handle. The pointer session and pin are dropped, but the panel's old dispatcher still holds the drag. trackDispatchers deliberately retains that dispatcher while the handle lives, so the drag's onEnd and cleanup wait until the whole surface tears down. The original handle needs an ending even when fresh input falls back to the root. A pointer cancel takes the same wrong route.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/dispatchCore.ts
- size: design
- cause: ending routes use the current hit dispatcher instead of the handle owner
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
