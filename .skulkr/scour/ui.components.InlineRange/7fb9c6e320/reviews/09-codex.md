## A custom transition breaks fill and mark direction updates
- where: packages/ui/src/components/InlineRange/rangeFlow.ts:53 (useRangeFlow)
- scenario: Give an InlineRange `style={{ transition: 'opacity 150ms' }}` to fade it in a toolbar, then switch an ancestor from LTR to RTL by changing its `dir` attribute outside React. The native thumb immediately travels from the right, but the custom transition replaces the border-color transition and no listener refreshes the fill direction or mark positions. They should follow the thumb after the direction changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.module.css
- size: design
- cause: flow detection depends on a replaceable transition
- confidence: sure

## InlineRange accepts children that make React throw
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:13 (InlineRangeProps)
- scenario: A caller tries to supply an opacity label as `<InlineRange value={50}>Opacity</InlineRange>`. The JSX typechecks through the inherited `children` prop, which is spread onto the native input. React throws because inputs are void elements. The public type should reject children and `dangerouslySetInnerHTML` before either reaches the input.
- evidence: read
- severity: low
- fix:
- size: design
- cause: inherited content props on a void control
- confidence: sure

## The property-row story can display a width the slider cannot select
- where: packages/ui/src/components/InlineRange/InlineRange.stories.tsx:18 (Row)
- scenario: Set the story's `step` arg to 5. The Width row starts at 6, which the native input and the fill snap to 5. The adjacent output still displays 6 until the user moves the slider. The example should display the same width as the thumb.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unsnapped state used as the readout
- confidence: sure

## A second value key can erase an unset slider's pending edit
- where: packages/ui/src/components/InlineRange/rangeSession.ts:272 (createInPlace)
- scenario: Focus an unset slider at its minimum. Press Home, then press ArrowLeft before releasing Home. If the caller prevents ArrowLeft's default to reserve it for navigation, neither key generates a native value event. ArrowLeft overwrites the pending Home event anyway. Home's keyup is ignored and ArrowLeft's keyup is vetoed, so the Home step never sets the value. Home should still commit the minimum.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one pending slot for overlapping keys
- confidence: sure

## A vertical bare labkit range translates its thumb along the track
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:75 (.range::-webkit-slider-thumb)
- scenario: Put a bare `<input type="range">` in a labkit root with `writing-mode: vertical-rl` and a theme whose thumb is larger than the track thickness. Labkit extends this skin onto the input, but the bare input never runs `useRangeFlow`. In Chromium it gets the horizontal thumb translation, moving the thumb along the vertical track and leaving it off-center across the track. Its translation should run across the track.
- evidence: read
- severity: low
- fix:
- size: design
- cause: shared thumb centering relies on component-only variables
- confidence: sure

## A pending unset key step can commit after a read-only interval
- where: packages/ui/src/components/InlineRange/rangeSession.ts:219 (hold)
- scenario: Focus an unset slider at its minimum and hold Home. Before releasing it, have the parent turn read-only on and off without moving focus. Home's keydown produced no value event, and entering read-only leaves its pending event intact. Releasing Home after read-only clears sets the slider to its minimum. The hold should discard the pending step so an edit started before the hold cannot finish after it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hold leaves the pending in-place key armed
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
