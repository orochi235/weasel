## Turning sweep on or off remounts the entire bar
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:264 (SegmentedBar)
- scenario: Focus a step in a multiple bar whose sweep is enabled only in edit mode, then toggle edit mode with a shortcut. The focused button is destroyed and recreated, losing focus. The row and its slot controls should survive the sweep setting change.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: conditional fragment around the row
- confidence: sure

## A rejected sweep still blocks drag scrolling on a curved bar
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:210 (SegmentedBar)
- scenario: On an overflowing curved bar, supply a sweep predicate that rejects an unmodified press. Drag an enabled label without modifiers. The sweep declines, but scroll also declines because the button has a sweep index. The press should be available to scroll the run.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentSweep.tsx
- size: design
- cause: scroll ownership checks sweep markup instead of gesture eligibility
- confidence: sure

## Canceling a sweep can undo an untouched selection after the list changes
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:117 (revertByValue)
- scenario: Sweep A and B in a multiple bar. While the pointer is down, a panel update reorders the list and selects C, which the sweep never reached. Press Escape. The fallback restores C to its press-time value along with A and B. It should undo only changes made by the sweep.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback snapshots all values without tracking sweep edits
- confidence: sure

## A second pointer can make Escape lose the original pointer's click guard
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:183 (SegmentSweeper)
- scenario: Start a sweep, then touch and release a second finger on the same bar while keeping the first down. Press Escape and release the first pointer over the original button. The second pointer overwrote the down flag, so Escape uses the lost-pointer path and the guard expires before the first release. A click from that release can toggle the restored segment.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared down flag tracks the last press instead of the sweep pointer
- confidence: likely

## Vertical bars consume horizontal arrow keys
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:202 (SegmentedBar)
- scenario: With a vertical radio bar focused on its first item, press Right. The component announces a vertical orientation but roving defaults to both axes, moves focus, changes the selected value, and prevents the key's default action. The vertical bar should navigate selection with Up and Down.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/segmentedRow.tsx
- size: function
- cause: straight layout orientation is never passed to roving focus
- confidence: sure

## A selected curved segment can lose its focus indicator in forced colors
- where: packages/ui/src/components/Segmented/segmentsAlong.module.css:128 (forced-colors rules)
- scenario: Use a forced-color theme in which the ordinary focus token matches Highlight and tab into a curved default radio bar. The selected segment opts out of forced color adjustment and sits over a Highlight stroke, but keeps the ordinary focus color. Its inset outline can disappear against the stroke. The straight selected segment switches its outline to HighlightText.
- evidence: read
- severity: low
- fix:
- size: line
- cause: curved selected states bypass selected-button focus selectors
- confidence: likely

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

<!-- done: 6 findings, files read: 10 -->
