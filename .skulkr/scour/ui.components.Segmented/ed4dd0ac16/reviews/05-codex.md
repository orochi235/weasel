## A bar gives distinct numeric and string values the same segment key
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:225 (SegmentedBar)
- scenario: Supply values 1 and '1' in a bar typed as string | number. Selection distinguishes them, but React receives duplicate fragment keys and a curved bar indexes the two measurements by the same key, so differently sized labels cannot each get their own measured length.
- evidence: read
- severity: low
- fix:
- size: line
- cause: string coercion discards the value type
- confidence: sure

## A mixed radio is announced as unchecked
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:163 (behaviorOf)
- scenario: Render the default single mode with value=null and mixedValues=['left']. Left is styled as mixed, but its radio is announced like every off option because aria-checked is false. The mixed state needs an accessible description or semantics that expose it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed selection collapsed into unchecked radio state
- confidence: sure

## The arc lab brings back mixed Italic after it has been resolved
- where: packages/ui/src/components/Segmented/lab/SegmentsArcView.tsx:48 (SegmentsArcView)
- scenario: Click Italic once to resolve its mixed state to on, then again to turn it off. It returns to mixed even though the second interaction explicitly turned it off.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mixed values are hard-coded
- confidence: sure

## Reordering each-mode items during a sweep restores values to the wrong controls
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:109 (Dispatch)
- scenario: Start with A on and B off. Sweep A off, then let the parent reorder the items to B, A while the pointer is down. Escape restores the press-time booleans by index through the latest each-mode model, which turns B on and leaves A off. The rollback should follow the original item identities.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/createLiveSelectionModel.ts, packages/ui-input/src/selection.ts
- size: design
- cause: live positional edits reuse an index-based snapshot after reordering
- confidence: sure

## Pointer cancellation can leave a bar refusing clicks until unrelated input arrives
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:60 (useSweepGuard)
- scenario: Cancel an active sweep with pointercancel. The guard installs a document capture listener for pointercancel while handling that very event, so the listener misses it. The pointer is already gone, yet the guard stays set and a subsequent button.click() is ignored until another pointer press or eligible key arrives.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/sweep/sweep.ts
- size: function
- cause: cancellation with a released pointer is treated like Escape with a held pointer
- confidence: sure

## Dragging a segment on an overflowing arc can scroll and sweep in the same gesture
- where: packages/ui/src/components/Segmented/segmentsAlong.tsx:43 (SegmentsAlong)
- scenario: Put a sweep-enabled multiple bar on an arc too short for its labels. Start on an enabled segment and drag tangentially. The curved row starts a scroll pointer session on press, and the segmented dispatcher also opens its sweep for that press. Scrolling moves the items under the sweep hit tests, so one drag can move the row and change its selection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentSweep.tsx, packages/ui/src/components/Along/useRunScroll.ts, packages/ui/src/components/Along/useRunRow.tsx
- size: design
- cause: curved scrolling opens a pointer session outside sweep arbitration
- confidence: likely

## A fitting curved bar can lose a touch sweep to page scrolling
- where: packages/ui/src/components/Segmented/segmentsAlong.module.css:3 (curved root)
- scenario: Place a sweep-enabled bar on a roomy arc in a scrolling page and drag a segment mostly vertically with a finger. The curved row has no touch-action rule when it fits, so native panning can cancel the pointer and revert the sweep. The straight version inhibits native panning.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentsAlong.tsx
- size: line
- cause: touch-action suppression is tied to run overflow
- confidence: likely

## Outer variants restyle independent bars in their slots
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:270 (flat segment rules)
- scenario: Open the flat column of the AfterSlot story. The inner Queue mode bar omits variant and gets the default pill root, but the outer flat selectors match its segments and apply flat outlines, fill, and other styling. The minimal column likewise applies minimal segment rules to the default inner bar.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: variant descendant selectors cross nested bar boundaries
- confidence: sure

## An explicit outer height overrides the smaller slot bar's own default
- where: packages/ui/src/components/Segmented/segmentedRow.tsx:105 (SegmentedRow)
- scenario: Give a default md parent height={40} and put a bar with no height in its after slot. The inner resolves to sm, but inherits --tb-h: 40px, which wins over the sm height formula. It draws 40px tall inside the padded 40px outer track and can be clipped.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentedControl.module.css, packages/ui/src/components/Segmented/segmentsAlong.tsx
- size: function
- cause: per-instance height override inherits into nested controls
- confidence: sure

## Adding a slot to one segment removes icon padding from every segment
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:72 (icon segment padding)
- scenario: Add after={false} to one item of an icon-only bar. Every segment now uses a cell with the SVG under the inner button, so neither size's direct SVG selector matches and all icons get text padding. The bar grows even with the slot closed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: glyph selector only covers bare segment buttons
- confidence: sure

## Forced colors leave flat and minimal selections using their theme colors
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:455 (forced-colors selection)
- scenario: In forced-colors mode, select a segment on a flat or minimal bar. The two-class variant rules outrank the one-class Highlight and HighlightText overrides, while forced-color-adjust: none still takes effect. The selection can retain an accent that clashes with the user's palette or is hard to distinguish on their system background.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: forced-colors declarations lose to variant selector specificity
- confidence: sure

## A straight minimal bar ignores its explicit height
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:216 (minimal variant)
- scenario: Set height={40} on a horizontal non-grid minimal bar. The row sets --tb-h, but minimal uses height: auto, so the control still fits its text height. The same component honors that option on the default and flat horizontal bars and on a tiled minimal bar.
- evidence: read
- severity: low
- fix:
- size: line
- cause: minimal height declaration drops the override
- confidence: sure

## Files read
packages/ui/src/components/Segmented/SegmentedBar.stories.tsx
packages/ui/src/components/Segmented/SegmentedBar.tsx
packages/ui/src/components/Segmented/index.ts
packages/ui/src/components/Segmented/lab/SegmentsArc.stories.module.css
packages/ui/src/components/Segmented/lab/SegmentsArc.stories.tsx
packages/ui/src/components/Segmented/lab/SegmentsArcView.tsx
packages/ui/src/components/Segmented/segmentCell.tsx
packages/ui/src/components/Segmented/segmentSweep.tsx
packages/ui/src/components/Segmented/segmentedControl.module.css
packages/ui/src/components/Segmented/segmentedRow.tsx
packages/ui/src/components/Segmented/segmentedVariant.ts
packages/ui/src/components/Segmented/segmentsAlong.module.css
packages/ui/src/components/Segmented/segmentsAlong.tsx

<!-- done: 12 findings, files read: 13 -->
