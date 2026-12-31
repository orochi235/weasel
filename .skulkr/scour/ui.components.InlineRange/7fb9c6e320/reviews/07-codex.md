## CSS-only direction changes leave the fill and marks reversed when transitions are disabled
- where: packages/ui/src/components/InlineRange/rangeFlow.ts:52 (useRangeFlow)
- scenario: Render a horizontal range at 25% with marks and `style={{ transition: 'none' }}`, then flip an ancestor's `dir` through the DOM without a React render. The browser moves the native thumb to the RTL position, but the fill and marks stay in LTR positions because no `transitionrun` fires. They should follow the native thumb regardless of the control's transition styling.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.module.css
- size: design
- cause: flow detection depends on an overridable CSS transition
- confidence: sure

## The shared skin moves a bare vertical range's thumb along the track instead of centering it across the track
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:75 (.range::-webkit-slider-thumb)
- scenario: A labkit trial renders a bare native range under `.lk-root` and styles it with `writing-mode: vertical-rl`. Labkit applies this skin with Less, so Blink lays out the vertical track but the thumb transform still uses the horizontal fallback and translates along Y. The vertical thumb needs an X offset to center across the track.
- evidence: read
- severity: low
- fix: packages/labkit/src/theme/base.less
- size: design
- cause: the shared skin needs flow properties supplied only by InlineRange
- confidence: sure

## An unset range can commit a key step that was interrupted by read-only
- where: packages/ui/src/components/InlineRange/rangeSession.ts:219 (hold)
- scenario: On a focused unset range whose thumb sits at min, press Home without releasing it. Make the range read-only, then editable again, before releasing Home. No native input fired, so the original keydown is still armed. Keyup commits min and clears the unset state even though becoming read-only should have ended the pending edit.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: hold clears pointer edits but leaves the pending key armed
- confidence: sure

## A plain press without a value change swallows the next standalone change
- where: packages/ui/src/components/InlineRange/rangeSession.ts:108 (letGo)
- scenario: Use a range with native handlers, click its current value, and release. Then add `onValueChange` and use the forwarded input ref to set a different value and emit a single bubbling `change`, the change-only path covered by the existing edit tests. The click produced no value event, but left `echo = 'plain'`. The next change consumes that flag and never reports the new value through the edit callback.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: a release arms echo suppression without checking for a value event
- confidence: sure

## A held range only prevents mouse and keyboard default actions
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:58 (HELD)
- scenario: On a touch browser that updates native ranges from touch events, touch and drag a focusable read-only range. Its touch handlers were dropped and no touch event is canceled, so the browser can run the native thumb movement and issue input events even though the session discards the edit. The thumb should stay at the controlled value throughout the touch.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: native touch behavior is left enabled on a held input
- confidence: likely

## An unset property announces the thumb's placeholder as its value
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:122 (InlineRange)
- scenario: Tab to an unset numeric property in `Properties/NumberControls.tsx`. That caller uses the minimum as the thumb position and shows a dash in the readout. InlineRange puts the placeholder number on the native slider without an accessible unset value description, so the slider exposes the minimum as an actual value. Its accessible value should convey the same unset state as the readout.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unset only affects edit bookkeeping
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
