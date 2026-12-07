## The arc lab's Italic toggle returns to mixed instead of turning off
- where: packages/ui/src/components/Segmented/lab/SegmentsArcView.tsx:48 (SegmentsArcView)
- scenario: Click the bottom arc's mixed Italic button twice → the first click displays it as on, but the second displays it as mixed again because the lab still supplies Italic in `mixedValues`. After the user's first click resolves Italic, the next click should turn it off.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hard-coded mixed values
- confidence: sure

## Distinct numeric and string segment values share a React key
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:225 (SegmentedBar)
- scenario: Render options with values 1 and '1' in the same typed bar, then reorder or remove one → the selection model treats them as distinct but React reconciles both under key '1', so DOM identity and focus can follow the wrong option. The keys should preserve the distinction between these supported values.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lossy key stringification
- confidence: sure

## An outer bar's variant restyles its nested bar
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:225 (minimal and flat segment rules)
- scenario: Open the AfterSlot story's minimal or flat outer bar → its nested bar requests the default variant, but outer variant selectors match every descendant segment. For example, the minimal parent's `.segmentSelected::before` rule removes the default inner bar's selected gloss. Segment variant rules should apply to the bar that owns the segment.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: variant selectors cross bar boundaries
- confidence: sure

## Flat and minimal selection styles override the forced-colors selection indicator
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:454 (forced-colors selected segment rule)
- scenario: Select a segment in a minimal bar in Windows High Contrast → the more specific minimal rules keep the background transparent and the text in the theme accent while the forced-colors rule disables browser color adjustments. The more specific flat rules similarly retain theme colors. Selected segments should use the system Highlight and HighlightText colors specified by the forced-colors rule.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: variant specificity defeats forced-colors overrides
- confidence: sure

## A minimal bar ignores its explicit height in a horizontal row
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:215 (minimal root)
- scenario: Set height to 32 and variant to minimal in the Tall story → the row emits the requested height as `--tb-h` but its minimal rule unconditionally applies `height: auto`. The explicit height should take precedence over the minimal variant's natural height.
- evidence: read
- severity: low
- fix:
- size: line
- cause: minimal height bypasses height custom property
- confidence: sure

## Canceling an each-mode sweep after reordering can change an untouched option
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:109 (Dispatch)
- scenario: Start in order [A, B] with A off and B on. Sweep A on and let its change handler reorder the items to [B, A]. Press Escape → the latest each-mode model restores the press-time booleans [off, on] by index, turning B off and leaving A on. Cancellation should restore A off and B on by value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx, packages/ui-input/src/createLiveSelectionModel.ts, packages/ui-input/src/selection.ts
- size: design
- cause: sweep snapshots use positions across item reordering
- confidence: sure

## An Alt-sweep can change a segment disabled during the drag
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:111 (Dispatch)
- scenario: Begin with only A on and all three segments enabled. Alt-drag from A → the first sweep step toggles all on. Have the consumer disable C when that update arrives, then drag over B. The next solo step turns C off using its press-time eligibility even though C is now disabled. Forward sweep changes should leave currently disabled options alone.
- evidence: read
- severity: low
- fix: packages/ui-input/src/selection.ts
- size: function
- cause: solo writes reuse press-time eligibility
- confidence: sure

## Unmounting a bar mid-sweep can register document listeners after cleanup
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:52 (useSweepGuard)
- scenario: Remove a bar from the tree while its sweep is active → React runs the bar's guard cleanup before the child dispatcher's passive cleanup. The dispatcher cancels the sweep and calls `swept('cancel')`, which installs four new document listeners after the guard's only cleanup ran. If the pointer never releases in this document, those listeners retain the guard until a later qualifying input.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: cancellation callback can rearm a disposed guard
- confidence: sure

## A vertical momentary bar is announced as a horizontal toolbar
- where: packages/ui/src/components/Segmented/segmentedRow.tsx:115 (SegmentedRow)
- scenario: Render a momentary bar with vertical orientation, or put it in a vertical run → it stacks vertically via `data-orientation` but its toolbar role has the implicit horizontal orientation because the root omits `aria-orientation`. Assistive technology should receive the vertical orientation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: resolved orientation only reaches CSS
- confidence: sure

## Escape misses a sweep in a bar portaled into an iframe
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:129 (Dispatch)
- scenario: Render the bar into a same-origin iframe using a React portal from the parent page, then begin a sweep and press Escape while the iframe has focus → the listener is on the parent window and never sees the iframe's keydown, so the sweep changes remain. Listen in the bar's window and use its document for the matching click guard.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: sweep listeners use global window and document
- confidence: sure

## Adding a slot removes group-disabled styling from segment buttons
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:107 (disabled segment rule)
- scenario: Render a disabled bar whose items do not individually set disabled, then add an `after` slot to one item → the buttons remain disabled, but the dimming and disabled cursor disappear because the outer span has the segment class and the inner button has the disabled state. A disabled bar with slots should retain the visual disability cues of a disabled bar without slots.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx, packages/ui/src/components/Segmented/segmentCell.tsx
- size: function
- cause: disabled state and visual selector land on different elements
- confidence: sure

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

<!-- done: 11 findings, files read: 13 -->
