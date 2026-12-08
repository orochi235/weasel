## A carry can enter a surface after it has been unregistered
- where: packages/routing/src/interactions/carry/carry.ts:122 (startCarry step)
- scenario: Move from surface A to surface B. A's leave callback synchronously removes B, for example by closing a panel. The carry already selected B and calls its enter callback after removal. A removed surface should receive no new stages.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: destination captured before leave callback
- confidence: sure

## A scaled sticky handle overcompensates for scroll once it sticks
- where: packages/routing/src/interactions/handleDrag/handleDrag.ts:149 (stuckOffsetOf)
- scenario: Start a drag on a top-stuck HTML handle with transform: scale(2) inside an untransformed overflow panel. Scroll the panel 20 pixels with the pointer stationary. The layout offset of the stuck handle increases by 20 and its own transform does not scale that offset, but the code subtracts 40 from the panel's 20-pixel scroll. Drag coordinates drift even though the handle stayed in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: own transform applied to layout offset
- confidence: sure

## Reserved-key checks miss shortcut matches supplied by the non-Latin layout fallback
- where: packages/routing/src/interactions/browserReservedKeys.ts:92 (keysOf)
- scenario: For a Ctrl+R press on a Russian layout, a binding naming the typed letter 'к' can match via event.key, while a binding naming 'r' can match the same physical KeyR via chordKey. The checker rejects the Latin binding but reports the typed-letter binding free even though the browser can reserve that same press.
- evidence: read
- severity: low
- fix:
- size: design
- cause: reserved keys modeled without layout aliases
- confidence: likely

## A boxless wrapper masks the real containing block during handle drag
- where: packages/routing/src/interactions/handleDrag/handleDrag.ts:78 (holds)
- scenario: An absolutely positioned handle sits under a display: contents wrapper with position: relative, inside a static overflow panel, under a positioned outer ancestor. The wrapper generates no box, so the outer ancestor holds the handle and the intervening overflow panel does not scroll it. The walk stops at the wrapper and subsequently counts the panel's scroll, shifting drag coordinates for a stationary handle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: containing block inferred from style on boxless ancestors
- confidence: sure

## The reverse app-switcher chord passes the reserved-key check
- where: packages/routing/src/interactions/browserReservedKeys.ts:44 (BROWSER_RESERVED_CHORDS)
- scenario: Register Shift+Cmd+Tab on macOS or Shift+Alt+Tab on Windows. The desktop uses these to switch backward between apps or windows. Only the unshifted forms are listed, so the exact Shift policy makes the checker report both shortcuts free.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reverse switcher chords missing
- confidence: sure

## A pointer session can survive its origin moving into another document
- where: packages/routing/src/interactions/pointerSession/pointerSession.ts:205 (onLostCapture)
- scenario: During a drag, adopt a captured handle into a same-origin iframe and append it before the next pointer event. Losing capture leaves the handle connected to its new document, so the old session ignores the loss. Its listeners remain in the original document, where they cannot see the release in the iframe, and its drag remains active until another recovery event.
- evidence: read
- severity: low
- fix:
- size: line
- cause: connectivity checked without checking the owning document
- confidence: likely

## One Escape reaches several Escape-enabled sessions on the same window
- where: packages/routing/src/interactions/pointerSession/pointerSession.ts:192 (onKey)
- scenario: Two independent handles open Escape-enabled sessions for two touch pointers. The first window capture listener consumes Escape to cancel its session. stopPropagation still permits the second listener on the same window to run, so that session cancels too despite the option saying the key goes no further than the session.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts
- size: function
- cause: propagation stopped without respecting an already consumed event
- confidence: sure

## A click guard can swallow an unrelated click without a new press or keydown
- where: packages/routing/src/interactions/pointerSession/swallowClick.ts:30 (swallowNextClick)
- scenario: A release arms the guard on an editor surface but generates no click. Before the timeout, a screen reader directly activates a button inside that surface. The accessibility activation can dispatch a click with no preceding pointerdown or keydown in the window, so the guard cancels the action as if it belonged to the release.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts, packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts
- size: design
- cause: clicks matched by target and time without release identity
- confidence: sure

## A finished threshold drag still reports itself as dragging
- where: packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts:97 (startThresholdDrag)
- scenario: Cross the threshold, retain the handle, then release or call cancel. isDragging() keeps returning true because it reports historical activation. A caller using the documented live state to re-enable interaction keeps treating the finished session as a drag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: activation flag returned without checking session lifetime
- confidence: sure

## Sweep sampling can skip a narrow visible item crossed by the pointer
- where: packages/routing/src/interactions/sweep/sweep.ts:150 (createSweepAction travel)
- scenario: A sweep across a scrolled grid crosses a column whose visible strip is 2 CSS pixels wide. For a move from x=0 to x=20, the hit tests fall at x=4, 8, 12, 16 and 20. An item visible only from x=9 to x=11 receives no enter, despite the sweep crossing it and the run's contract promising crossed items.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fixed-distance hit sampling
- confidence: sure

## A recycled sweep element changes identity in only one direction
- where: packages/routing/src/interactions/sweep/sweep.ts:97 (isOther)
- scenario: A virtualized item element is reused, changing its key from a string id to an object identity in a sweep that accepts both key types. The current item stays the old string item and the new item receives no enter. A corresponding object-to-string change does emit enter. A change of key representation on a recycled element should count in both directions.
- evidence: read
- severity: low
- fix:
- size: line
- cause: object-key fallback examines only the incoming key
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

<!-- done: 11 findings, files read: 14 -->
