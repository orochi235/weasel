## A flat or minimal parent restyles the default bar in its after slot
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:225 (variant segment selectors)
- scenario: Open AfterSlot and look at the selected queue segment in the flat variant → the nested Queue mode bar has a default well but its segments get the outer flat variant's borders and fills. In the minimal variant the outer rules also strip the nested selection's glass. The nested bar should keep its chosen variant while inheriting the smaller size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: variant selectors match descendant bars
- confidence: sure

## Minimal horizontal bars ignore explicit height
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:215 (variant_minimal)
- scenario: Set height={32} and variant="minimal" on an ordinary horizontal bar → SegmentedRow writes --tb-h but the variant sets height to auto, so a one-line label still determines the height instead of the caller's 32 px.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: variant bypasses the height custom property
- confidence: sure

## Numeric and string values can collide as segment keys
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:225 (SegmentedBar)
- scenario: Supply items with values 1 and "1" to a SegmentedBar<string | number> along a curve and give their labels different widths → selection treats them as separate values, but both share a React key and a measurement key, so the curved layout cannot retain their separate widths.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: string coercion erases value type
- confidence: sure

## Removing an item during an Alt-sweep can emit undefined or throw
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:109 (Dispatch)
- scenario: Alt-sweep A in a three-item bar, remove the third item while the pointer stays down, then reach B → soloSweepFrom still applies the press-time indices 0, 1 and 2 to the live two-item model. In each mode the edit can dereference a missing item at index 2. In multiple mode a previously reached index that is now out of bounds can instead append undefined to the value array. Changes should stay tied to existing item identities.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/selection.ts
- size: design
- cause: snapshot indices applied to a live item list
- confidence: sure

## Alt-sweep can change a segment after it becomes disabled
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:111 (Dispatch)
- scenario: Start an Alt-sweep on A when A alone is on → the first solo turns all three items on. Have the parent disable C in response. Reaching B then turns C off even though C is now disabled. Hit testing rejects newly disabled cells but the bulk update bypasses that check.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/selection.ts
- size: function
- cause: solo writes use press-time eligibility
- confidence: sure

## A non-sweeping bar blocks touch scrolling
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:32 (.root)
- scenario: Start a vertical touch scroll on an ordinary single or momentary bar inside a scrollable panel → the root unconditionally sets touch-action: none, so the browser cannot pan even though those bars have no sweep gesture.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx, packages/ui/src/components/Segmented/segmentedRow.tsx
- size: function
- cause: sweep touch policy applied to every straight bar
- confidence: sure

## One after slot removes compact icon padding from every segment
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:72 (glyph padding selectors)
- scenario: Add an after slot to one item in an icon-only bar → all the segments become span cells, so their SVGs are grandchildren of .segment and neither glyph padding rule matches. Existing icon buttons get text padding and the bar widens or clips sooner.
- evidence: read
- severity: low
- fix:
- size: line
- cause: icon selectors assume the segment is the button
- confidence: sure

## Adding an after slot removes the disabled appearance for a held bar
- where: packages/ui/src/components/Segmented/segmentCell.tsx:31 (SegmentCell)
- scenario: Disable a whole bar with disabled={true} and add after={false} to one item → ButtonTooltip disables all the actual buttons, but every segment's appearance moves to a span that receives only the individual item's disabled prop. The CSS dimming rule no longer matches and the bar looks enabled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx, packages/ui/src/components/Segmented/segmentedControl.module.css
- size: function
- cause: cell styling omits disabled scope
- confidence: sure

## Forced colors hides the selected fill in flat and minimal bars
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:455 (forced-colors selected styling)
- scenario: Use flat or minimal in Windows high contrast → the forced-colors rule opts out of color adjustment but its one-class selector loses to the variant's two-class selector. The selected state keeps the theme accent fill and text in flat, or the theme accent text and no fill in minimal, instead of the intended Highlight and HighlightText.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: forced-colors style loses on specificity
- confidence: sure

## Italic visibly returns to mixed after being turned off in the arc lab
- where: packages/ui/src/components/Segmented/lab/SegmentsArcView.tsx:48 (SegmentsArcView)
- scenario: Click the mixed Italic segment to turn it on, then click it again to turn it off → the story always supplies Italic in mixedValues, so the second click exposes mixed again instead of the off state the user chose.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mixed state hardcoded after resolution
- confidence: sure

## Unmounting during a sweep can leave the click guard's document listeners attached
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:52 (useSweepGuard)
- scenario: Remove a bar while a sweep is active, such as by closing its panel with another input → the parent's passive cleanup removes the listeners currently registered, then the child dispatcher's passive cleanup cancels the sweep and calls swept('cancel'), installing document listeners after cleanup. They stay attached until a later pointer release, press, or qualifying key.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cancellation can rearm an unmounted guard
- confidence: likely

## Touch sweeps on short curved bars can be canceled by native scrolling
- where: packages/ui/src/components/Segmented/segmentsAlong.module.css:24 (.root > [data-segment])
- scenario: Enable sweep on a curved bar whose items fit the run, place it inside a touch-scrollable panel, and drag along segments with a vertical component → the curved items leave touch-action at auto because Along only disables touch panning when its row overflows. The browser can take over the gesture as a pan and cancel the sweep, although the equivalent straight sweep suppresses panning.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx, packages/ui/src/components/Segmented/segmentsAlong.tsx
- size: function
- cause: curved sweep omits touch-action policy
- confidence: sure

## Disabled curved segments remain visible past a scrolled end
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:107 (.segment disabled styling)
- scenario: Scroll a curved bar until a disabled segment is fully past an end → Along sets opacity to zero for the past item, but the later disabled rule has equal specificity and sets opacity back to 0.5 when its stylesheet wins. The item can stay visible at the endpoint on top of the visible segments instead of disappearing.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/segmentsAlong.module.css
- size: line
- cause: disabled opacity overwrites run clipping
- confidence: likely

## Files read
packages/ui/src/components/Segmented/SegmentedBar.stories.tsx
packages/ui/src/components/Segmented/SegmentedBar.tsx
packages/ui/src/components/Segmented/index.ts
packages/ui/src/components/Segmented/lab/SegmentsArc.stories.module.css
packages/ui/src/components/Segmented/lab/SegmentsArc.stories.tsx
packages/ui/src/components/Segmented/lab/SegmentsArcView.tsx
packages/ui/src/components/Segmented/segmentCell.tsx
packages/ui/src/components/Segmented/segmentSweep.tsx
packages/ui/src/components/Segmented/segmentedControl.module.css
packages/ui/src/components/Segmented/segmentedRow.tsx
packages/ui/src/components/Segmented/segmentedVariant.ts
packages/ui/src/components/Segmented/segmentsAlong.module.css
packages/ui/src/components/Segmented/segmentsAlong.tsx
<!-- done: 13 findings, files read: 13 -->
