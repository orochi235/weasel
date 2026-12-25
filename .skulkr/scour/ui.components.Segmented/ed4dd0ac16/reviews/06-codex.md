## A curved bar reserves drags that its sweep rejects
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:210 (ownsPress)
- scenario: Put a long bar on a short curved run and pass a sweep predicate that permits only Alt presses. An ordinary drag starting on a segment neither sweeps nor scrolls the bar. The same dead zone occurs on a disabled segment. Those presses should remain available to the run's scroll behavior.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentSweep.tsx, packages/ui/src/components/Along/useRunScroll.ts
- size: design
- cause: drag reservation checks an attribute without checking whether the sweep accepts the press
- confidence: sure

## Another finger's press corrupts sweep cancellation tracking
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:183 (SegmentSweeper)
- scenario: Start sweeping with one finger, then put a second finger on the bar and lift that finger while the first remains down. If Escape now cancels the sweep, finish treats the original pointer as lost and clears the click guard on a timer. Releasing the original pointer later can activate a segment as a click if the release produces one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: finish reads the down state of the most recent press instead of the sweep pointer
- confidence: likely

## A key press can unguard a canceled sweep before its pointer releases
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:87 (useSweepGuard)
- scenario: Cancel a mouse sweep with Escape while still holding the button, then press an ordinary key such as Shift followed by an arrow. The arrow clears the cancellation guard and removes its release listener. A later release over the original button can click and change the selection that Escape restored. Keyboard interaction can be allowed while the canceled pointer's release remains guarded.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: design
- cause: one global flag guards both keyboard and pointer clicks
- confidence: likely

## Canceling after a reorder undoes changes to segments the sweep never touched
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:179 (SegmentSweeper)
- scenario: Sweep across A in an each-mode bar, then let the backing view independently turn on C and reorder the items before Escape. Cancellation takes the by-value path and turns C back off even though this sweep never reached it. C's independent change should survive cancellation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reordered rollback applies the full press-time snapshot by value
- confidence: sure

## Canceling an edit of a mixed segment can leave it off
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:180 (SegmentSweeper)
- scenario: Enable sweeping on the same controlled text-style bar pattern as MultipleWithMixed. Sweep from mixed Italic to set it on. Its onChange resolves Italic and removes it from mixedValues. Escape reverts the on-list only, leaving Italic off instead of restoring its previous mixed state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx, packages/ui-input/src/selection.ts
- size: design
- cause: the sweep editing contract can restore selected values only
- confidence: sure

## A curved minimal bar drops its explicit height
- where: packages/ui/src/components/Segmented/segmentsAlong.module.css:42 (.root variant rules)
- scenario: Set height to 32 on a minimal bar inside a curved Along. SegmentsAlong sets the height custom property, but minimal segments use the intrinsic label height and line height. The equivalent straight minimal bar honors 32px, as both curved default and curved flat use the height for their segments.
- evidence: read
- severity: low
- fix:
- size: line
- cause: curved minimal segments have no block-size rule consuming the height
- confidence: sure

## Forced colors hide keyboard focus on a curved mixed segment
- where: packages/ui/src/components/Segmented/segmentsAlong.module.css:133 (.root mixed forced-colors rule)
- scenario: In forced-colors mode, move keyboard focus onto an ordinary curved mixed segment without an after slot. Its dashed mixed-state outline stays the same when it gains focus because the mixed rule overrides the button's focus-visible outline. The focused segment needs a visible change while retaining its mixed indicator.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mixed-state marker and focus ring use the same CSS outline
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
