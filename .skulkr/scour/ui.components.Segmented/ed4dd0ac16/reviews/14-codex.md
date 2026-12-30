## Turning sweep off during a drag can throw
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:215 (useSegmentSweepDrags)
- scenario: Start a sweep and turn sweep off in the first onInput callback. The latest configuration becomes null while the dispatcher still holds the drag. Moving to another segment or ending the drag dereferences null, so the preview may never be restored and onCancel may never fire.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: active drag dereferences a nullable configuration
- confidence: sure

## A sweep commits its preview after the bar becomes read-only or disabled
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:212 (useSegmentSweepDrags)
- scenario: Sweep from an off segment to turn it on, set readOnly or disabled while the pointer is down, then release. Later steps are refused but finish still calls commit. The edit callback convention requires cancellation and restoration of any preview when the control becomes held.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: usability is checked for steps only
- confidence: sure

## Space or Enter can commit another edit while a sweep is active
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:217 (SegmentedBar)
- scenario: Focus a segment in a multiple selection, sweep it with the mouse and press Space before releasing. The roving handler immediately runs the keyboard edit through selectionRoving, then the sweep can commit separately on release. The edit callback convention requires refusing key edits during a drag.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentSweep.tsx
- size: function
- cause: the keyboard action has no active-sweep check
- confidence: sure

## Removing a swept option can still commit that option on release
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:223 (useSegmentSweepDrags)
- scenario: In a multiple bar with an initially empty value, sweep across A and B, then remove B from the options before releasing. Further reaches stop, but the live edit rebases the reached values by identity and still commits A and B. The edit callback convention requires cancellation when the target is removed.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: item changes stop new reaches without checking whether the edit lost its target
- confidence: sure

## Refill reaches replacement options after a sweep has stopped reaching items
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:220 (useSegmentSweepDrags)
- scenario: In a refill bar with A on and B off, drag to turn A off. Add C before releasing. The new item list makes moved() refuse further reaches, but finish builds the refill from the new list and turns C on even though C was absent from the sweep's starting options.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: release-time refill bypasses the sweep's item-order guard
- confidence: sure

## An outer sweep disables native touch panning inside its slot
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:39 (sweeping root)
- scenario: Put an independent button in a segment's after slot in a sweep-enabled bar on a scrollable page. Swipe vertically starting on that button. The sweep yields the press, but touch-action:none on the bar still blocks native page scrolling from the slot. The slot should retain its own touch behavior.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentsAlong.module.css
- size: function
- cause: the touch-action rule covers the slot as well as the sweep target
- confidence: sure

## A curved mixed segment with a slot loses its highlighted keyboard focus outline in forced colors
- where: packages/ui/src/components/Segmented/segmentsAlong.module.css:151 (mixed focus rule)
- scenario: With forced colors enabled, Tab onto a mixed segment in a curved default bar whose items include an after slot. The span carries data-state and the dashed mixed outline, while the inner button holds focus. The rule that thickens the dashed outline in Highlight never matches, so the focus state the stylesheet defines for a mixed segment is absent in the cell form.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: state and focus are on different elements
- confidence: sure

## The curved well cuts short segments that the row intentionally draws past the track
- where: packages/ui/src/components/Segmented/segmentsAlong.tsx:100 (Well)
- scenario: Fit a default curved bar whose measured segment widths total four pixels more than the track length. useRunRow allows an eight-pixel overhang without scrolling and draws the segments whole. Well clamps their extent to the track before adding its rim, shortening the painted well and potentially painting a selected end cap at the wrong boundary. The well should cover the same full segment extent as the non-scrolling row.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the well clips its extent even for an unscrolled row
- confidence: sure

## Switching selection modes mid-sweep drops the old owner's cancellation
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:204 (useSegmentSweepDrags)
- scenario: Preview a sweep through a multiple bar's onInput, then rerender the same bar in each mode with sweep still enabled and the same segment values. The value order check passes. The live selection model continues the gesture against the new owner, whose different edit kind opens fresh state. The former owner's preview never gets its restoration or onCancel, and further reaches can edit the new owner with the old press's target state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: design
- cause: active sweep has no selection-owner check
- confidence: sure

## Escape's sweep guard rejects clicks from an unrelated pointer
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:129 (useSweepGuard)
- scenario: Cancel a touch sweep with Escape while the finger is down, then click a segment with a mouse. The guard correctly keeps waiting for the touch pointer's release, but rejects the mouse click too because it checks only whether a click has nonzero detail. It should suppress the canceled pointer's pending click while accepting clicks from another pointer once the edit is over.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: pointer-specific cancellation uses a bar-wide click flag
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

<!-- done: 10 findings, files read: 10 -->
