## A vertical native range still paints a horizontal fill
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:134 (.filled)
- scenario: Set `style={{ writingMode: 'vertical-lr', height: 120 }}` on an InlineRange to get a vertical native slider. Its thumb travels vertically, but the default gradient still changes from left to right, and any marks are positioned along the horizontal axis. The fill and marks should follow the thumb's travel.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx, packages/ui/src/components/InlineRange/rangeDirection.ts
- size: design
- cause: paint geometry assumes horizontal writing mode
- confidence: likely

## A native drag can resume after a read-only interval
- where: packages/ui/src/components/InlineRange/rangeSession.ts:151 (hold)
- scenario: Start dragging a controlled InlineRange that uses only the native `onChange`, switch it to read-only, then clear read-only before releasing the mouse. The press stays `plain`, so the next movement reaches the caller's `onChange` and updates the value. A press interrupted by a hold should stay dead through release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hold only converts presses with value edit callbacks
- confidence: sure

## A drag that started without edit callbacks can acquire them mid-press and lose its commit
- where: packages/ui/src/components/InlineRange/rangeSession.ts:67 (onInput)
- scenario: Start a native-only drag, then enable `onValueInput` and `onValueChange` on the same range before the next move. That move starts a value edit and can preview, even though the press remains `plain`. Release takes the cancel path, rolls the preview back, and suppresses the following native change event. The press should keep the native-only behavior selected at pointerdown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: input starts an edit using current callback availability while release uses the original press kind
- confidence: sure

## Releasing an unrelated key can commit an unset value
- where: packages/ui/src/components/InlineRange/rangeSession.ts:184 (createInPlace.onKeyUp)
- scenario: At the minimum of an unset range, hold Shift, press Home, then release Shift while Home is still down. The Shift keyup commits the minimum and clears the pending Home press. The in-place edit should wait for Home's keyup.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pending keydown is consumed by any keyup
- confidence: sure

## The first no-op value key after window blur cannot resolve an unset range
- where: packages/ui/src/components/InlineRange/rangeSession.ts:127 (onKey)
- scenario: At the minimum of an unset range, press the thumb, switch windows during the press, and release the mouse in the other window. Return with the range still focused and press Home. The stale press is cleared and the browser leaves the thumb at minimum, but no edit commits because Home was never armed. The first Home should resolve the unset value to the minimum.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale-press recovery bypasses the in-place key path
- confidence: sure

## Canceling a drag can reopen its listeners after the range unmounts
- where: packages/ui/src/components/InlineRange/rangeSession.ts:103 (track.onCancel)
- scenario: Preview a drag inside a popover whose `onValueCancel` synchronously closes the popover with `flushSync`. Press Escape. `letGo` clears the press and invokes the callback, unmount cleanup runs, and then the Escape handler opens a dead session on the detached input. Its document listeners, and the pressed-range entry added by the Escape path, survive until a later matching pointer event or blur. Teardown should leave no session on the removed control.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation reopens pointer tracking after invoking caller code
- confidence: sure

## CSS direction changes can flip the thumb while leaving the fill and marks reversed
- where: packages/ui/src/components/InlineRange/rangeDirection.ts:14 (useRangeDirection)
- scenario: Change the direction of an ancestor by toggling a CSS class outside the range's React render, for example when switching the language of a surrounding host application. When that class sets `direction: rtl` without changing `dir`, the native thumb flips immediately, while the fill and marks keep using their previous sides until the range renders again. The paint should track the thumb even when the component receives no new props.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineRange/InlineRange.module.css
- size: design
- cause: computed direction is sampled only on React commits
- confidence: sure

## Implicit touch capture can cancel the range inside a closed shadow root
- where: packages/ui/src/components/InlineRange/rangeSession.ts:120 (onTaken)
- scenario: Mount the range inside a web component's closed shadow root and drag it by touch in a browser that implicitly captures the pointer to the range. The document's capture listener sees a composed path that omits the range, treats its own capture as capture by another element, and cancels tracking. A capture held by the range should leave the drag active.
- evidence: read
- severity: low
- fix:
- size: function
- cause: capture ownership is inferred from the document-visible composed path
- confidence: likely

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

<!-- done: 8 findings, files read: 10 -->
