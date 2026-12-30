## Turning off sweep mid-drag makes the drag throw

- where: packages/ui/src/components/Segmented/segmentSweep.tsx:215 (useSegmentSweepDrags)
- scenario: Start a multiple sweep, let it preview a change, then set `sweep={false}` on the same bar before releasing. The mounted dispatcher retains the run, while its latest sweep props become null. Release or Escape dereferences null before the edit can finish or clear its preview. Removing sweep should retire the active edit cleanly.
- evidence: read
- severity: medium
- size: function
- cause: active drag dereferences nullable live configuration
- confidence: sure

## Switching between multiple and each loses the active sweep edit

- where: packages/ui/src/components/Segmented/segmentSweep.tsx:204 (useSegmentSweepDrags)
- scenario: Start a sweep in multiple mode with an `onInput` preview, then switch the same bar to each mode with the same values and sweep still enabled. On Escape the live model asks the new each model to continue the prior multiple edit. That creates a fresh edit, so the old preview never receives its rollback or `onCancel`. The same handoff on release also loses the pending commit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: design
- cause: live sweep continuation crosses incompatible edit modes
- confidence: sure

## A reordered bar renders a sweep draft on the wrong values

- where: packages/ui/src/components/Segmented/segmentSweep.tsx:234 (useSegmentSweepDrags)
- scenario: Sweep onto A in a multiple bar with items A and B and no `onInput`, then reorder the items to B and A while holding the pointer. The render asks the draft for the new indices, but the draft uses the last committed selection model's old index-to-value mapping. B lights up in A's place until another render or the end of the drag. The draft should stay attached to A.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: design
- cause: render-time draft lookup uses previous commit's indices
- confidence: sure

## Releasing a sweep after the items change can select new items

- where: packages/ui/src/components/Segmented/segmentSweep.tsx:220 (useSegmentSweepDrags)
- scenario: Start a refill-enabled multiple sweep that turns off the sole selected filter A. Replace the list with filters B and C before release, with neither selected. The move path stops reaching items when the values change, but the release path sees an empty selection and turns B and C on, even though neither was present at the press. Release should finish the existing edit without reaching the replacement items.
- evidence: read
- severity: medium
- size: line
- cause: refill bypasses the sweep's value-order guard
- confidence: sure

## A held bar can commit a sweep after becoming read-only

- where: packages/ui/src/components/Segmented/segmentSweep.tsx:216 (useSegmentSweepDrags)
- scenario: Sweep from an off item in a writable multiple bar, then set `readOnly` before releasing. The current access check stops additional reaches, but release still commits the accumulated draft through `onChange` while read-only. The held control should abandon the pending edit and clear its preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: access checked on reach but omitted at edit completion
- confidence: sure

## Pointer tracking retains touches released while sweep is off

- where: packages/ui/src/components/Segmented/segmentSweep.tsx:154 (usePressingPointers)
- scenario: Touch a sweeping bar, turn sweep off before lifting, and lift while it is off. Listener teardown removes the release listeners and keeps the touch's ID in the set. Repeat with fresh touch IDs on the same mounted bar and the set keeps growing. Tracking teardown should release the pointer records it can no longer observe.
- evidence: read
- severity: low
- size: line
- cause: listener teardown leaves the down-pointer set populated
- confidence: sure

## One canceled sweep can suppress another pointer's click

- where: packages/ui/src/components/Segmented/segmentSweep.tsx:129 (useSweepGuard)
- scenario: Start a touch sweep and cancel it with Escape while keeping that finger down on a touchscreen laptop. Click an enabled segment with the mouse. The mouse press leaves the canceled touch's guard intact, and the mouse click is discarded because the guard checks only click detail. The guard should suppress the canceled touch's release click while letting an independent pointer activate a segment.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: pointer-specific cancellation tracked by a bar-wide click flag
- confidence: sure

## A mixed cell cannot show its focused mixed-state outline

- where: packages/ui/src/components/Segmented/segmentedControl.module.css:492 (forced-colors mixed focus rule)
- scenario: In forced-colors mode, Tab or arrow to a mixed segment in a bar with an `after` slot on any item. The mixed dashed outline is on the wrapping span and keyboard focus is on its button. The span never matches `:focus-visible`, so the focused mixed-state outline never appears and the button draws its ordinary inset ring instead. The same mismatch affects the default curved bar's mixed outline.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/segmentsAlong.module.css
- size: line
- cause: mixed focus selectors target the visual wrapper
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

<!-- done: 8 findings, files read: 10 -->
