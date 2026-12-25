## An unrelated key release confirms an unset value
- where: packages/ui/src/components/InlineRange/rangeSession.ts:184 (createInPlace)
- scenario: With an unset range at its minimum, hold Home and tap Shift before releasing Home. Shift's keyup consumes the recorded Home keydown and commits the minimum while Home is still down. The pending edit should wait for the matching key release.
- evidence: read
- severity: low
- size: function
- cause: keyup ignores the key identity
- confidence: sure

## A prevented pointer press still claims Escape and can confirm an unset value
- where: packages/ui/src/components/InlineRange/rangeSession.ts:112 (createRangeSession)
- scenario: A consumer vetoes a pointer press with the input's forwarded onPointerDownCapture and onMouseDown handlers, for example while a competing tool owns input. The native pointerdown listener still starts a live session even when the capture handler has already prevented the event. Escape is claimed while the button is down. If the press generates a click and the range is unset, release also arms a commit even though the consumer blocked the press.
- evidence: read
- severity: medium
- size: function
- cause: press ownership ignores defaultPrevented
- confidence: sure

## The first immovable value key after a window blur cannot confirm an unset range
- where: packages/ui/src/components/InlineRange/rangeSession.ts:127 (createRangeSession)
- scenario: Start a press on an unset range at its minimum, switch away while still holding the button, and release it outside the window. Return with focus on the range and press Home. The stale press is cleared, but Home is never recorded, so its keyup cannot confirm the minimum as documented.
- evidence: read
- severity: low
- size: line
- cause: stale press recovery skips in-place key arming
- confidence: sure

## An unset click can be confirmed on a later unrelated activation
- where: packages/ui/src/components/InlineRange/rangeSession.ts:91 (createRangeSession)
- scenario: Press the thumb of an unset range without moving it, move vertically outside the range without changing its value, and release over a different element in a browser that targets the click at their common ancestor. The range arms a click confirmation but never receives that click. A later pointerless activation, such as a call to click() through its forwarded ref, consumes the stale arm and commits. The arm should only accept the click belonging to the release that created it.
- evidence: read
- severity: low
- size: function
- cause: click authorization outlives its pointer sequence
- confidence: likely

## A held slider leaves touch-driven native value changes enabled
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:56 (HELD)
- scenario: On a touchscreen browser where a range moves on touchstart or touchmove, drag a read-only range or one disabled with a reason. Its native element remains enabled, and blocking mousedown does not block the touch default. The dead session suppresses callbacks but never prevents the native change or puts the held value back itself, so the thumb can move under the drag while the painted fill still shows the held value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx, packages/ui/src/components/InlineRange/rangeSession.ts
- size: function
- cause: immovability relies on canceling mouse and keyboard defaults
- confidence: likely

## Adding edit callbacks mid-press starts an edit whose release cancels it
- where: packages/ui/src/components/InlineRange/rangeSession.ts:67 (createRangeSession)
- scenario: Render a controlled range with native onChange and conditionally install onValueInput and onValueChange after the first drag movement, such as when a property row enters its editing state. The press is classified as plain, but subsequent input opens an edit under the new callbacks. Its release still takes the plain branch and cancels that edit. The original press classification should keep edit callbacks out of this gesture, or the gesture should give the new edit a normal release.
- evidence: read
- severity: low
- size: function
- cause: input opens edits during presses classified as plain
- confidence: sure

## Vertical native ranges still receive horizontal fill and marks
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:137 (.filled)
- scenario: Pass the supported style prop with writingMode set to vertical-lr and a tall height to make a straight vertical native range. The thumb travels vertically, but the fill gradient points left or right and every mark stays at top 50% while its horizontal position varies. Fill and marks should follow the thumb's travel axis.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineRange/InlineRange.module.css, packages/ui/src/components/InlineRange/InlineRange.tsx, packages/ui/src/components/InlineRange/rangeDirection.ts
- size: design
- cause: paint coordinates assume horizontal thumb travel
- confidence: sure

## Files read

packages/ui/src/components/InlineRange/InlineRange.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.tsx
packages/ui/src/components/InlineRange/InlineRange.tsx
packages/ui/src/components/InlineRange/index.ts
packages/ui/src/components/InlineRange/pressedRanges.ts
packages/ui/src/components/InlineRange/rangeDirection.ts
packages/ui/src/components/InlineRange/rangeSession.ts
packages/ui/src/components/InlineRange/thumbValue.ts
packages/ui/src/components/InlineRange/useRangeEdit.ts

<!-- done: 7 findings, files read: 10 -->
