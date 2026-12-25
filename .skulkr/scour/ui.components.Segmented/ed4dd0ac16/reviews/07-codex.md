## A declined sweep still blocks scrolling an overflowing curved bar
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:210 (ownsPress)
- scenario: Set `sweep={({ modifiers }) => modifiers.alt}` on a curved bar with overflowing segments. Drag a visible segment without Alt. The sweep declines, but the scroll drag also declines because any marked segment is treated as owning the press. The ordinary drag should scroll to the hidden segments.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: scroll exclusion tests the sweep marker instead of whether the sweep accepted the press
- confidence: sure

## A second pointer can make Escape misclassify a sweep cancellation
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:183 (SegmentSweeper.finish)
- scenario: Start a touch sweep with finger A, tap the row with finger B and lift B, then press Escape while A is still down. B replaces the tracked pointer and its release clears the down flag. Escape then uses the short lost-pointer guard even though A still needs a release guard.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancel checks the latest pointer's down flag instead of the owning pointer's
- confidence: sure

## Escape cannot restore a mixed segment resolved by a sweep
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:177 (SegmentSweeper.begin)
- scenario: Use a multiple bar with a mixed italic segment and an onChange that clears mixed flags for values it changes, as in MultipleWithMixed. Sweep from Italic, then press Escape. The rollback removes Italic from the selected values but leaves it off. Its initial state was mixed and the rollback gives the caller no way to recover that state from the selection callback.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx, packages/ui-input/src/selection.ts
- size: design
- cause: sweep rollback carries boolean membership only
- confidence: sure

## Reordering during a sweep makes Escape undo unrelated item updates
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:117 (revertByValue)
- scenario: In an each-mode bar sweep across A and B, then receive a new item order and an independent update that turns C on. Escape turns C off even though the sweep never reached it. The reorder fallback applies the press-time state of every surviving value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reordered rollback tracks the entire bar instead of the values the sweep changed
- confidence: sure

## Disabled sweep bars consume page-pan gestures
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:208 (SegmentedBar)
- scenario: Disable a straight multiple bar with sweep enabled inside a vertically scrolling panel. A finger starting on the bar cannot pan the panel because the row still gets data-sweeps and touch-action none, although every sweep candidate is rejected.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the touch-action marker ignores whether the bar is held
- confidence: sure

## The toolbar's cross-axis arrows move focus and prevent page scrolling
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:202 (SegmentedBar)
- scenario: Focus the first button of a horizontal momentary bar in a scrolling panel and press Down. The bar consumes the key and moves focus to its next action. An ordinary horizontal toolbar should leave Down to the page. A vertical momentary bar similarly consumes Left and Right despite declaring vertical orientation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one-axis toolbars use the roving hook's both-axis default
- confidence: sure

## A mixed segment can lose its keyboard focus ring in forced colors
- where: packages/ui/src/components/Segmented/segmentsAlong.module.css:133 (forced-colors mixed segment rule)
- scenario: In a curved default bar with forced colors enabled, tab to a mixed segment without a slot. Its mixed-state outline overrides the button's focus-visible outline. The outline looks the same before and after focus enters, so a keyboard user cannot see that focus arrived.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mixed-state and keyboard-focus indicators share the outline property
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
