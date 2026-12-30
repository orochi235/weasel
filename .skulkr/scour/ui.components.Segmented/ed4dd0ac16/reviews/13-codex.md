## A sweep can dereference null when the caller turns sweep off mid-drag
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:215 (useSegmentSweepDrags)
- scenario: A multiple bar previews a sweep through onInput and the caller removes sweep during that preview. SegmentedBar passes null to the hook, which publishes it as latest.current through a non-null assertion. The active run still reads latest.current on subsequent motion or termination, so it throws instead of ending the edit and clearing its draft.
- evidence: read
- severity: medium
- size: function
- cause: active run reads nullable configuration
- confidence: sure

## A canceled sweep blocks unrelated pointer clicks
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:129 (useSweepGuard)
- scenario: Cancel a sweep with Escape while keeping the initiating pointer down, then click another segment with a second pointer. The guard explicitly keeps listening for the first pointer, but sweeping checks only the click count and suppresses the second pointer's click too. Only the canceled pointer's release click should be swallowed.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: click guard ignores pointer identity
- confidence: sure

## A sweep commits after the whole bar becomes disabled or read-only
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:215 (useSegmentSweepDrags)
- scenario: Drag across two enabled segments so the caller previews a new value. Set disabled or readOnly while the pointer remains down, then release. The reach handler skips further segments, but the run has no liveness check and still commits the preview. The edit callback contract requires the hold to cancel the edit and restore the preview after the render that applies it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: whole-bar hold only guards individual sweep steps
- confidence: sure

## Keyboard activation starts a second edit during a sweep
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:217 (SegmentedBar)
- scenario: Focus a multiple bar's button, start a pointer sweep and press Space without releasing. Selection's roving action still calls the model's press handler and fires onChange during the drag. Releasing the sweep can then commit again or overwrite the key edit. The edit callback contract requires key edits during a drag to be refused and their default prevented.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentSweep.tsx
- size: function
- cause: keyboard actions bypass sweep state
- confidence: sure

## Refill depends on whether onInput writes the preview back
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:219 (useSegmentSweepDrags)
- scenario: A multiple bar holds A on, enables refill, and uses onInput to log preview values while updating value only in onChange. Sweep from A to turn it off. At release run.drafted returns undefined because onInput exists, and model.stateOf still sees A on, so refill is skipped and onChange receives an empty list. The same edit without onInput refills. Refill should use the final sweep value in either case.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/selection.ts
- size: design
- cause: uses the rendered preview to decide the committed value
- confidence: sure

## The mixed-value story leaves italic mixed after soloing underline
- where: packages/ui/src/components/Segmented/SegmentedBar.stories.tsx:156 (MultipleWithMixed)
- scenario: Open the story with bold on and italic mixed, then Alt-click underline to solo it. Italic is off in both the old and new boolean lists, so the story keeps it mixed even though solo explicitly sets the other segments off. The example only clears mixed states that become on.
- evidence: read
- severity: low
- size: design
- cause: infers resolved mixed states from boolean membership changes
- confidence: sure

## A sweep commits a removed segment's value
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:222 (useSegmentSweepDrags)
- scenario: Sweep an off segment B on in a multiple bar with commit-only callbacks. Remove B from items before release, such as when the available options refresh. The order check stops further reaches, but commit rebases the draft by value and sends B to onChange even though it is gone. The edit contract requires cancellation when the target is removed.
- evidence: read
- severity: medium
- size: function
- cause: item-list changes only stop further reaches
- confidence: sure

## Forced-colors mixed segment cells keep a dashed outline but lose its focus treatment
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:492 (mixed focus rule)
- scenario: In forced-colors mode, add an after slot to a multiple bar with a mixed segment and focus that segment's button. The dashed mixed outline is on the cell span, while focus lands on the child button. The rule that thickens the outline and changes it to Highlight never matches the cell, unlike the same segment without a slot.
- evidence: read
- severity: low
- size: line
- cause: mixed focus selector assumes the painted element is focusable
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
