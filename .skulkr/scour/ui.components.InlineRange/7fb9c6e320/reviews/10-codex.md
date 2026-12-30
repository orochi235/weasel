## An ancestor's CSS-only direction change can leave the fill and marks reversed
- where: packages/ui/src/components/InlineRange/rangeFlow.ts:52 (useRangeFlow)
- scenario: Give a mounted range `style={{ transition: 'none' }}` and toggle `dir` on an ancestor through the DOM without rerendering the range. At 25%, the native thumb switches to the right-hand quarter and the fill and marks keep their original left-to-right placement. The computed flow should also update the paint when transitions are disabled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.module.css
- size: design
- cause: flow observation depends on an overridable CSS transition
- confidence: sure

## A canceled tap can still open a new edit after pointerup
- where: packages/ui/src/components/InlineRange/rangeSession.ts:80 (createRangeSession.onInput)
- scenario: Begin a touch tap away from the thumb in a browser that delivers the tap's input after pointerup. Cancel the press with Escape from a connected keyboard before lifting the finger. Pointerup clears the dead press, then the delayed input clears the canceled echo and opens an edit whose change commits the tap. The canceled tap should reach neither the value callbacks nor the native input handlers.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cancellation only survives release for change without input
- confidence: likely

## A committed unset drag can be committed again by its click
- where: packages/ui/src/components/InlineRange/rangeSession.ts:110 (createRangeSession.letGo)
- scenario: Use an unset range with a commit-only callback that sends the value to an asynchronous model. Drag its thumb and release on the input with the native change arriving before pointerup, an ordering the edit tests cover. Change commits the drag and clears the edit. Pointerup then arms the in-place click and the release's click commits again because the asynchronous model still renders unset. The drag should commit once.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a cleared edit is mistaken for a press with no value events
- confidence: sure

## A vetoed pointer press still consumes Escape
- where: packages/ui/src/components/InlineRange/rangeSession.ts:155 (createRangeSession.onPress)
- scenario: Put a range with value callbacks in a dialog and use its documented `onPointerDown` prop to call `preventDefault()` for a modifier-assisted press. The range opens a live pointer session before the React handler vetoes the gesture. Pressing Escape before releasing the mouse is swallowed by the range, so the dialog cannot handle it even though the vetoed press produced no edit. The veto should keep the range from claiming Escape or marking the range as pressed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer ownership ignores the caller's press veto
- confidence: sure

## An unset keyboard step survives a read-only interval
- where: packages/ui/src/components/InlineRange/rangeSession.ts:219 (createRangeSession.hold)
- scenario: Press Home at the minimum of an unset range and keep the key down. An external state update makes the range read-only and then editable again before keyup, with focus staying on the range. Releasing Home commits the unset value from the pre-hold keydown. Becoming read-only should abandon the pending step.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a hold leaves pending key state armed
- confidence: sure

## A vertical bare labkit range offsets the thumb along the track
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:75 (.range::-webkit-slider-thumb)
- scenario: Place a bare native range under `.lk-root` on a vertical writing-mode surface. Labkit extends this rule onto the input, but only the InlineRange component installs the flow properties. In Chromium and WebKit the transform uses its horizontal defaults, shifting the thumb up along the track while leaving it against the track's side. The shared skin should center the thumb across the vertical track.
- evidence: read
- severity: low
- fix: packages/labkit/src/theme/base.less
- size: design
- cause: the shared stylesheet needs flow values written only by InlineRange
- confidence: sure

## Files read

packages/ui/src/components/InlineRange/InlineRange.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.tsx
packages/ui/src/components/InlineRange/InlineRange.tsx
packages/ui/src/components/InlineRange/index.ts
packages/ui/src/components/InlineRange/pressedRanges.ts
packages/ui/src/components/InlineRange/rangeFlow.ts
packages/ui/src/components/InlineRange/rangeSession.ts
packages/ui/src/components/InlineRange/thumbValue.ts
packages/ui/src/components/InlineRange/useRangeEdit.ts
<!-- done: 6 findings, files read: 10 -->
