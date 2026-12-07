## Numeric and string values can collide as segment keys
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:225 (SegmentedBar)
- scenario: Supply distinct values 1 and "1" in the same bar → both become the same React key and curved measurement key, so a curved bar cannot track the two labels' distinct widths and updates can reuse the wrong segment identity. Both values should retain their own identity.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: string coercion discards value type
- confidence: sure

## A changing item list can make Alt-sweep toggle the wrong value or throw
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:109 (Dispatch)
- scenario: Start an Alt-sweep on the first of three enabled each-mode items. While the pointer is down, remove the third item, then sweep onto the second. The press-time solo targets still include index 2, but the live selection edit uses the new two-item list and can call onChange on an undefined item. Reordering similarly redirects stored targets to different values. The sweep should keep targets tied to the original values or cancel safely when they change.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: press-time indices applied to a changing live list
- confidence: sure

## Escape can restore each-mode state to different items after a reorder
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:119 (Dispatch)
- scenario: Begin a regular sweep with A off and B on, reaching A to turn it on. Reorder the items to B, A while holding the pointer, then press Escape. The latest each-mode edit restores the press-time booleans by index, turning B off and leaving A on. Cancellation should restore A and preserve B.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: cancel snapshot ordered by mutable indices
- confidence: sure

## An outer bar's variant also styles segments inside its slot
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:227 (minimal segment rules)
- scenario: Put a default nested bar in the after slot of a minimal bar, as in the AfterSlot story. The outer variant's descendant selectors match the inner segments and remove their selected background, shadow and gloss. A flat outer bar likewise applies flat borders and fills to the inner default segments. Each bar should apply its variant to its own segments.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: variant selectors cross nested bar boundaries
- confidence: sure

## Adding a slot changes icon-only segment padding throughout the row
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:72 (icon segment padding)
- scenario: Add an after badge to one item in an icon-only alignment bar. Every segment becomes a cell and the SVG becomes a child of cellButton, so neither icon padding selector matches any segment. Even items without a slot gain text-label padding and make the whole bar wider. Icon labels should keep the compact padding in cell mode.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: icon selector assumes a direct SVG child
- confidence: sure

## Disabling a slotted bar leaves its segment cells looking enabled
- where: packages/ui/src/components/Segmented/SegmentedBar.tsx:245 (SegmentedBar)
- scenario: Disable a whole bar with an after slot, using its disabled prop or a Disabled scope. ButtonTooltip disables or marks each inner button, but SegmentCell receives only the item-level disabled flag. The outer cell carries the visual state, so it keeps its enabled opacity, pointer cursor and hover styles. The cells should show the effective disabled state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentedControl.module.css
- size: function
- cause: cell receives local disabled state only
- confidence: sure

## Forced colors hide selection in minimal bars
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:454 (forced-colors selected rule)
- scenario: With forced colors active, select an item in a minimal bar. The more specific minimal rule keeps the background at none and the color at accent-fg, while the generic forced-color-adjust override still takes effect. The selected item misses the promised Highlight and HighlightText treatment.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: forced-colors rule loses to variant specificity
- confidence: sure

## The arc lab brings back a mixed state after the user resolves it
- where: packages/ui/src/components/Segmented/lab/SegmentsArcView.tsx:48 (SegmentsArcView)
- scenario: Click the mixed Italic segment to turn it on, then click it again to turn it off. Because the story always passes Italic in mixedValues, it goes back to mixed. After the user resolves Italic to on and then off, the lab should show off.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: mixed values hard-coded across edits
- confidence: sure

## Unmounting an active sweep can leave its document listeners behind
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:52 (useSweepGuard)
- scenario: Remove the whole bar while a sweep is active. React runs the parent's passive cleanup before the child's dispatcher cleanup. The child cancels its sweep and calls swept('cancel') after the guard cleanup, installing four document listeners on behalf of the removed bar. They should be removed on unmount even if the original pointer never releases in this document and there is no later input.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: child teardown registers listeners after parent cleanup
- confidence: sure

## Sweep cancellation listens in the wrong window for a portaled bar
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:129 (Dispatch)
- scenario: Portal a swept bar from the main React tree into a same-origin iframe and start a drag inside it. Escape in the frame never reaches the outer window's listener, and the dispatcher has keyboard handling disabled. Escape should restore the selection in the frame as it does in the main document.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: global window and document used for element-owned input
- confidence: sure

## A second pointer can disarm the click guard after Escape
- where: packages/ui/src/components/Segmented/segmentSweep.tsx:63 (useSweepGuard)
- scenario: Cancel a mouse sweep with Escape while still holding its button. Touch the screen with another pointer before releasing the mouse over the original segment. The document pointerdown clears the guard even though the canceled pointer is still down. If its release produces a click, that click can press the segment after cancellation instead of being consumed.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: guard does not track pointer identity
- confidence: likely

## Touch sweeps on a short curved bar can turn into page scrolling
- where: packages/ui/src/components/Segmented/segmentsAlong.module.css:3 (curved root)
- scenario: Put a sweep-enabled curved bar whose items fit its track on a vertically scrollable page. Drag a finger vertically across its segments. The curved root lacks the straight bar's touch-action rule, and the run's rule only applies to overflowing rows. The browser can take the gesture for page scrolling and cancel the sweep. A sweep-enabled curved bar should reserve that drag just as a straight bar does.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: touch-action omitted on nonoverflowing curved sweep targets
- confidence: likely

## An overflowing curved bar starts scrolling from drags inside its slot
- where: packages/ui/src/components/Segmented/segmentsAlong.tsx:60 (SegmentsAlong)
- scenario: Place a draggable control in after on a curved bar that overflows. Press and drag that control along the curve. The outer row's capture handler starts a scroll session from the slot press and takes pointer capture once the drag crosses its threshold. The slot control should own that drag without the outer row moving or capturing it.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: run scroll capture includes slot descendants
- confidence: sure

## A horizontal minimal bar ignores the height prop
- where: packages/ui/src/components/Segmented/segmentedControl.module.css:216 (minimal root)
- scenario: Change the Tall story to minimal, or render a straight untiled horizontal minimal bar with height 32. The row sets --tb-h but the minimal rule overrides height with auto, leaving it at its natural text height. An explicit height should still apply in this variant.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: minimal height override drops the custom property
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

<!-- done: 14 findings, files read: 13 -->
