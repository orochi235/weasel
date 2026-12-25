## An overlong curved bar reserves scrolling drags for sweeps that decline them

- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:210 (ownsPress)
- scenario: Put a multiple bar on a short arc and supply `sweep={({ modifiers }) => modifiers.alt}`. Drag an ordinary segment without Alt. The sweep declines the press, but the scroll drag also declines it because the target carries a sweep index. A drag the sweep does not take should still be able to scroll the run.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunScroll.ts
- size: design
- cause: scroll eligibility checks the sweep marker instead of press ownership
- confidence: sure

## A second pointer can cause Escape to leave the first sweep's release click unguarded

- where: packages/ui/src/components/Segmented/segmentSweep.tsx:183 (SegmentSweeper)
- scenario: Start a sweep with one finger. Press and release a second finger on the same row while the first finger stays down. Press Escape. The second finger's release cleared the shared down flag, so the cancellation uses the lost-pointer guard and clears it on a timer. The first finger's later release can click a segment after the sweep was undone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation reads the last pointer's down state instead of the sweep pointer's
- confidence: likely

## Escape after a reorder undoes selection changes on segments the sweep never touched

- where: packages/ui/src/components/Segmented/segmentSweep.tsx:117 (revertByValue)
- scenario: Start a normal sweep over A and B in an each-mode bar. An independent setting update turns C on and reorders the bar before Escape. Cancellation walks the press-time snapshot of every value and sets C back to off even though the sweep never reached it. The unrelated setting change should survive.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: rollback snapshots all values and ignores the sweep's write set
- confidence: sure

## Hover replaces the selected label color on a default curved bar

- where: packages/ui/src/components/Segmented/segmentedControl.module.css:121 (segment hover rule)
- scenario: Hover a selected segment in a default curved bar. The row paints the selection stroke and omits the `segmentSelected` class. The hover rule wins over the curved on-state color and changes the label to the ordinary foreground, which can be illegible on the accent stroke. The label should keep its on-accent color.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentsAlong.module.css
- size: line
- cause: hover exclusion recognizes the straight selection class only
- confidence: sure

## A sweep can change its first segment after it becomes disabled

- where: packages/ui/src/components/Segmented/segmentSweep.tsx:189 (SegmentSweeper)
- scenario: Press an enabled segment in multiple mode with a normal sweep, then let an app update disable it before the pointer crosses the drag threshold. Crossing the threshold still enters the saved first item, bypassing the later hit-test eligibility check. The disabled segment changes anyway.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: first sweep entry trusts press-time eligibility
- confidence: sure

## A curved well keeps observing a detached first segment when cells are introduced

- where: packages/ui/src/components/Segmented/segmentsAlong.tsx:132 (useWellEnds)
- scenario: Add an `after` slot to the second item of a mounted default curved bar while preserving the first item's value. The first item changes from a button to a cell, keeping its key. The well's resize observer still watches the original detached button. Resizing the control without changing the root box can leave the rounded-end measurement stale.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resize observation follows the key rather than the measured element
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

<!-- done: 6 findings, files read: 10 -->
