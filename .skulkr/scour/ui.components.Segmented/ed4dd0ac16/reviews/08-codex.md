## A conditional sweep blocks curved scrolling even when it declines the press
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:210 (ownsPress)
- scenario: An overflowing curved bar uses `sweep={(press) => press.modifiers.alt}`. Drag a segment without Alt. The sweeper declines the drag, but the row also declines scrolling because the button bears the sweep index. The ordinary drag should scroll the row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentSweep.tsx, packages/ui/src/components/Along/useRunRow.tsx
- size: design
- cause: scroll exclusion tests sweep configuration instead of press ownership
- confidence: sure

## Vertical toolbar intercepts horizontal arrows
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:202 (SegmentedBar)
- scenario: Give a straight momentary bar vertical orientation and press Right on its first button. The row announces vertical orientation, but roving uses its default both-axis navigation, moves focus, and prevents the key's default behavior. The cross-axis key should remain available to the page.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/segmentedRow.tsx
- size: function
- cause: resolved orientation reaches markup but not roving options
- confidence: sure

## Escape after a reorder rolls back selections the sweep never touched
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:177 (SegmentSweeper)
- scenario: Sweep across A in an each-mode bar, then let an external update turn C on and reorder the items while the pointer is down. Escape restores A, but also turns C off even though the sweep never visited C. Canceling the sweep should preserve C's independent update.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/selection.ts
- size: function
- cause: reorder rollback restores the entire press-time snapshot
- confidence: sure

## Reordering back to the original order resumes a sweep that had stopped
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:178 (SegmentSweeper)
- scenario: Start sweeping A, B, C. While the pointer is down, reorder the items to A, C, B and then back to A, B, C. Cross an unvisited segment. The sweep edits it because the current order matches the original again, despite the stated rule that it reaches no more once the values move.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/segmentSweep.tsx
- size: function
- cause: invalidation compares the current order without remembering a change
- confidence: sure

## A second pointer's release can let a canceled sweep's click through
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:183 (SegmentSweeper)
- scenario: With a mouse sweep still down, press and release a touch pointer inside the same bar, then press Escape and release the mouse over its starting button. The tracker now reports the released touch pointer, so cancellation is classified as lost and the guard clears on a timer. The later mouse click can toggle the button after Escape restored it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentSweep.tsx
- size: function
- cause: cancellation checks the most recent pointer's down state instead of the sweep pointer's
- confidence: likely

## Disabled selected segments on a curved well keep a fully saturated fill
- where: packages/ui/src/components/Segmented/segmentsAlong.module.css:18 (disabled segment rule)
- scenario: Select a disabled option in a default curved bar, such as a currently selected view that has become unavailable. The label dims, but the selected accent stroke stays full strength because it is painted separately from the disabled segment. In the straight bar the entire selected segment dims.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/segmentsAlong.tsx, packages/ui/src/components/Segmented/segmentedRow.tsx, packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: the SVG well receives selection state without disabled state
- confidence: sure

## Forced colors can hide the focus ring on selected minimal cells
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:451 (minimal cell focus rule)
- scenario: Open the minimal AfterSlot example in forced colors and focus the selected Queue button. The selected cell is painted Highlight and opts out of forced color adjustment. The minimal cell focus rule has greater specificity than the forced-colors override, so its outline still uses the theme focus token and can blend into Highlight instead of using HighlightText.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/segmentedControl.module.css
- size: line
- cause: the variant focus selector outranks the forced-colors selector
- confidence: sure

## Files read
packages/ui/src/components/Segmented/SegmentedBar.stories.tsx
packages/ui/src/components/Segmented/SegmentedBar.tsx
packages/ui/src/components/Segmented/index.ts
packages/ui/src/components/Segmented/segmentCell.tsx
packages/ui/src/components/Segmented/segmentSweep.tsx
packages/ui/src/components/Segmented/segmentedControl.module.css
packages/ui/src/components/Segmented/segmentedRow.tsx
packages/ui/src/components/Segmented/segmentedVariant.ts
packages/ui/src/components/Segmented/segmentsAlong.module.css
packages/ui/src/components/Segmented/segmentsAlong.tsx

<!-- done: 7 findings, files read: 10 -->
