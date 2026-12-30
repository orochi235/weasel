## Turning sweep off during a drag makes the active sweep throw
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:177 (useSegmentSweepDrags)
- scenario: Start dragging a multiple bar with `sweep` enabled, then turn it off while the pointer is down, for example from the first `onInput`. The committed ref becomes null and the drag registration stops offering new presses. The existing run has no liveness check and still uses that ref. Releasing or pressing Escape reaches `latest.current.swept` and throws before the edit or draft can clear. The active run should end cleanly when its configuration is removed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: design
- cause: active run dereferences a nullable registration
- confidence: sure

## Canceling a sweep can suppress a click from a different pointer
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:129 (useSweepGuard)
- scenario: Cancel a pen sweep with Escape while the pen stays down, then click an enabled segment with a mouse. The mouse's press deliberately leaves the pen's guard armed, but the guard refuses the mouse click too because it checks only the click count. The new mouse click should work while the canceled pen's eventual click is still suppressed.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: click suppression is shared across pointers
- confidence: sure

## Refill previews newly inserted items that the sweep cannot commit or restore
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:221 (useSegmentSweepDrags)
- scenario: In an each-mode filter with refill, sweep its last selected item off, then insert an unselected item with its own `onInput` while the pointer is down. The order check stops further reaches. At release, refill still applies to all current items and calls the new item's `onInput(true)`. The each edit excludes keys missing from its initial snapshot when committing or backing out, so that item receives neither a commit nor a rollback and can stay previewed indefinitely. The edit must account for every item it previews.
- evidence: read
- severity: medium
- size: function
- cause: release refill bypasses press-time identity boundary
- confidence: sure

## Disabling or locking a bar mid-sweep still lets the sweep commit
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:217 (useSegmentSweepDrags)
- scenario: Start a multiple sweep with `onInput` previewing values, then set the bar read-only before releasing. The next reach is skipped but release still calls `run.commit()` and delivers the earlier preview to `onChange`. The edit callback contract requires restoring the preview and calling `onCancel` once the bar becomes held, even if it becomes editable again before release.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx, packages/routing/src/interactions/sweep/sweep.ts
- size: design
- cause: access is checked for each reach but never terminates the run
- confidence: sure

## Keyboard activation can edit a bar during its pointer sweep
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:217 (SegmentedBar)
- scenario: With a multiple bar focused on an off segment, drag from that segment until its draft shows it on, then press Space with the pointer still down. Roving passes Space to the plain selection model and calls `onChange` before the sweep ends. The edit callback contract requires preventing the key's default and refusing the key edit during the drag.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentSweep.tsx
- size: design
- cause: keyboard activation has no active-sweep check
- confidence: sure

## Curved wells end early when the bar fits with a small overhang
- where: packages/ui/src/components/Segmented/segmentsAlong.tsx:100 (Well)
- scenario: Place a default curved bar on an open run 6px shorter than its measured segments. The row stays out of scroll mode and lays out the buttons with 3px extending on each tangent. The well and its lit paths are based on a stretch clamped to the run, so the well begins and ends 3px inboard from where its rim should begin and end around those buttons. For an unscrolled row the well should follow the buttons onto the tangent and apply its rim there.
- evidence: read
- severity: low
- size: function
- cause: well clipping does not distinguish fit slack from scrolling
- confidence: sure

## Forced-colors mixed focus styling misses buttons in cells
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:492 (forced-colors mixed focus rule)
- scenario: In forced-colors mode, give a mixed bar any item with an `after` slot, then tab to a mixed segment. Its cell draws the dashed mixed outline but the focused node is the child button. The mixed focus selector never matches, and the button draws its ordinary focus ring instead of thickening the dashed outline in Highlight as it does for a mixed segment without a cell. The curved default rule also targets the cell instead of its button.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/segmentsAlong.module.css
- size: line
- cause: mixed-state focus selector assumes the state element takes focus
- confidence: sure

## A sweeping parent bar blocks native touch panning from its after slot
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:39 (straight sweep touch-action rule)
- scenario: Put a nested, non-sweeping bar in the `after` slot of a sweeping bar on a touch-scrollable page. A swipe starting on the nested bar cannot pan the page because the ancestor sweep rule sets `touch-action: none` on the whole outer bar. The outer sweep declines that press, and the same nested bar allows page panning when used alone. Touch suppression should cover the outer segments that can own the sweep. The curved sweep selector likewise includes the slot through its cell.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/segmentsAlong.module.css
- size: function
- cause: touch-action is applied above independent slot content
- confidence: sure

## The mixed-selection story leaves italic mixed after a solo
- where: packages/ui/src/components/Segmented/SegmentedBar.stories.tsx:156 (MultipleWithMixed)
- scenario: In the story's initial state, Alt-click Underline. The bar sends an array containing only Underline. The story retains Italic in `mixedValues` because Italic was absent from both arrays, so it still renders mixed after the solo. The documented Alt-press in multiple mode turns every other usable segment off.
- evidence: read
- severity: low
- size: design
- cause: membership changes alone cannot identify a mixed item explicitly turned off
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

<!-- done: 9 findings, files read: 10 -->
