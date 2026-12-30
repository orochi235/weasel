## Removing sweep support during a drag throws from the active sweep
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:215 (useSegmentSweepDrags)
- scenario: Start a multiple-selection sweep, render the same bar with sweep={false}, and release or press Escape. The row keeps its DOM root and the existing drag is still registered with the active pointer session, but latest.current is now null and the sweep dereferences it. The edit should end cleanly and clear or restore its preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active sweep callbacks require live props after sweep removal
- confidence: sure

## A sweep can commit after the bar becomes disabled or read-only
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:217 (useSegmentSweepDrags)
- scenario: Start turning off a filter segment with a sweep, then disable the bar before releasing. The sweep skips future held segments but still calls onChange on release. If the bar is enabled again before release, the same drag can resume editing. The Edit callbacks convention requires cancel and preview restoration as soon as the hold takes effect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no sweep lifetime check for a held bar
- confidence: sure

## Space or Enter starts another edit while a sweep is active
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:217 (SegmentedBar)
- scenario: Focus a segment in a multiple-selection bar, start a pointer sweep, then press Space or Enter while holding the pointer down. The roving key handler immediately commits a toggle, and the sweep can independently commit when released. The Edit callbacks convention requires preventing the key edit during the drag.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentSweep.tsx
- size: function
- cause: the keyboard activation path ignores the sweep lifetime
- confidence: sure

## Refill checks the displayed selection instead of what the sweep will commit
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:219 (useSegmentSweepDrags)
- scenario: Start with only Monday selected in a multiple-selection bar with sweep and refill. Supply an onInput that observes previews without writing them to value, as the Edit callbacks convention allows. Sweep from Monday to turn it off. On release its draft is undefined because onInput owns preview, so the refill check sees Monday still selected in value and onChange receives an empty list. It should receive all enabled days.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/selection.ts
- size: design
- cause: display state used as pending edit state
- confidence: sure

## Removing a swept segment can commit a value that is no longer an option
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:222 (useSegmentSweepDrags)
- scenario: Sweep onto an unselected item in a multiple-selection bar and remove that item from items before releasing. The order guard stops further reaches, but commit still reports the removed value because the live edit carries its reached values into the new model. The Edit callbacks convention calls for onCancel when a target is removed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target removal only blocks new reaches
- confidence: sure

## Changing between multiple and each mode abandons the old owner's preview
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:204 (useSegmentSweepDrags)
- scenario: Start a multiple-mode sweep that previews via onInput, then render the same instance in each mode with the same item values and sweep still enabled. On Escape, the live model continues against the each-mode selection, whose edit cannot adopt a multiple-mode run. The previous owner's onCancel never fires and its preview remains. An owner change should cancel through the previous owner's callbacks.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: edit continuation does not recognize selection owner changes
- confidence: sure

## A sweep predicate that declines touch still prevents page panning
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:228 (SegmentedBar)
- scenario: Use the documented per-press predicate with sweep={(p) => p.modifiers.shift}, as in the sweep tests, in a straight bar on a scrollable page. Drag a finger on the bar with no modifier. The predicate declines and routing leaves the press alone, but data-sweeps has already applied touch-action: none to the whole row, so the page cannot pan even though there is no sweep.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentedControl.module.css
- size: design
- cause: touch policy assumes every sweep predicate accepts touch
- confidence: sure

## A canceled touch sweep can swallow later taps after its release is missed
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:129 (useSweepGuard)
- scenario: A sweep is canceled on window blur while a touch pointer is down. If its release is missed while the window is away, taps after returning use new pointer IDs. The guard only clears on an event from the old ID, but filters clicks from every pointer, so subsequent taps can all be swallowed. Only the canceled pointer's release click should be refused.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: pointer-specific cleanup paired with a bar-wide click flag
- confidence: likely

## Scroll chevrons change the corner radius of curved flat segments with slots
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:302 (flat segment corner selectors)
- scenario: Use a flat curved bar with an after slot, so its segments are spans, and enough items to show a trailing scroll chevron. RunEnds inserts another span after the last segment, so that segment loses its last-of-type corner radius. Scroll to the end and the chevron disappears, restoring the radius on the same segment. A scroll indicator should not decide which segment is last.
- evidence: read
- severity: low
- fix:
- size: line
- cause: type-based edge selector counts the scroll indicator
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
