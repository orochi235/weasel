## A centered overflow labels the straight extensions with curved geometry
- where: packages/ui/src/components/Along/runBend.ts:21 (insideOf)
- scenario: An arc row uses centered overflow and places a tab center past an end. The item follows the straight endpoint tangent, but its inside marker uses the continued arc's bend and orientation. The marker should describe the placement actually used.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/runSlots.ts
- size: function
- cause: bend lookup ignores the placement's extension mode
- confidence: sure

## Percentage-plus-length column gaps collapse to zero
- where: packages/ui/src/components/Along/useItemLengths.ts:126 (gapPx)
- scenario: Style a curved toolbar with column-gap: calc(5% + 4px). The computed mixed-unit expression reaches cssPx and parses as zero, so the row places items with no gap instead of 5% of the content width plus 4px.
- evidence: read
- severity: medium
- size: function
- cause: numeric-prefix parsing of unresolved CSS math
- confidence: sure

## CSS direction changes can leave curved rows in the old reading order
- where: packages/ui/src/components/Along/useRowRun.ts:20 (useInlineDirection)
- scenario: Toggle an ancestor's RTL class from an independent component without changing its dir attribute or rendering the row. Computed direction changes immediately, but the run still lays its items in the previous order.
- evidence: read
- severity: medium
- size: function
- cause: direction observer filters out class and style changes
- confidence: sure

## Replacing a curved bar's root leaves text and gap observers on the detached element
- where: packages/ui/src/components/Along/runText.ts:56 (useRunText)
- scenario: Change a mounted curved Bar between its ordinary div and status footer roots. The layout effects read the replacement on that commit, but the observer effects depend on the unchanged ref object. A subsequent child-only label edit leaves the bent text stale, and a later ancestor density change can leave the gap stale.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useItemLengths.ts, packages/ui/src/components/Along/useRowRun.ts
- size: design
- cause: observer lifecycle is keyed by ref identity instead of its DOM target
- confidence: sure

## Ellipsized labels are copied in full and can paint over their neighbors
- where: packages/ui/src/components/Along/runText.ts:140 (linesIn)
- scenario: Give a curved toolbar chip a fixed-width label with overflow hidden, white-space nowrap and text-overflow ellipsis. The native line is hidden and the SVG receives the complete string, centered on the full Range bounds. The SVG paints the undisplayed characters up to the clipping boundary and loses the ellipsis.
- evidence: read
- severity: medium
- size: design
- cause: DOM Range measures logical text instead of the rendered truncation
- confidence: sure

## A text node's SVG can be positioned against an ancestor outside its angled item frame
- where: packages/ui/src/components/Along/runText.ts:263 (lay)
- scenario: Put a rotated inline-block label inside a curved chip, for example a small caption tilted another 15 degrees. Its Range reflects both rotations and its copy inherits both transforms, but the path is mapped back through only the item's rotation. The extra tilt is applied again to the path and skews its alignment on the run.
- evidence: read
- severity: low
- size: function
- cause: copy coordinates use the item turn instead of the copy's actual coordinate transform
- confidence: sure

## Curved copies can lose the styling that made labels legible
- where: packages/ui/src/components/Along/runText.ts:230 (sheetFor)
- scenario: Style curved-bar label text with a dark color and a light -webkit-text-fill-color for a dark theme. The visible copy uses the dark currentColor even though the original rendered light glyphs. This can make the label unreadable against its background.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/runText.module.css
- size: function
- cause: copy hard-codes currentColor and original fill is overwritten
- confidence: sure

## Adding text copies changes selectors that govern the existing label
- where: packages/ui/src/components/Along/runText.ts:198 (make)
- scenario: A toolbar item contains direct label text followed by a shortcut badge span styled via :first-child, or a parent style using a direct-child span selector. Injecting the bend span changes which element matches, or applies the badge styling to the copy host itself. Bending the label should preserve the original child styling.
- evidence: read
- severity: medium
- size: design
- cause: copy host is inserted into the consumer's light-DOM sibling list
- confidence: sure

## A slight overflow can curve item centers beyond the track while claiming to fit
- where: packages/ui/src/components/Along/useRunRow.tsx:78 (useRunRow)
- scenario: Lay a 106px sequence on a 100px arc with default scroll overflow, with a 4px icon or divider at either endpoint. Scrolling is disabled by the 8px slack, yet a divider's center can fall outside the run and use hold, pinning it to the endpoint instead of preserving the centered whole row and its spacing.
- evidence: read
- severity: low
- size: line
- cause: hold mode is selected from the overflow option even when scrolling is disabled
- confidence: sure

## A second focus reveal can jump to the opposite end of an oversized item
- where: packages/ui/src/components/Along/useRunScroll.ts:141 (useRunScroll)
- scenario: On a 100px track, focus a 150px item that starts at 0 with following items. Reveal targets offset 50 to expose its tail. Focus another descendant of the same item and reveal targets 0 to expose its start. Repeated focus within one control moves the row back and forth despite the item already occupying the entire visible run.
- evidence: read
- severity: medium
- size: function
- cause: each reveal demands full containment even when it is impossible
- confidence: sure

## Curved text misses layout changes that leave the measured item width alone
- where: packages/ui/src/components/Along/runText.ts:65 (useRunText)
- scenario: A fixed-width curved toolbar item contains a label whose line-height changes at a viewport media-query breakpoint. Keep the toolbar box and item width fixed. The native baseline moves without a DOM mutation or font load, and neither the box shape nor item lengths triggers a render. The copy stays at the old baseline.
- evidence: read
- severity: medium
- size: design
- cause: text copies are invalidated by commits, DOM mutations and font loads only
- confidence: sure

## Text at a track crossing can bend along the other branch
- where: packages/ui/src/components/Along/runText.ts:253 (lay)
- scenario: Lay labels along a figure-eight path supplied to Along. When a label sits near the crossing, its baseline offset can put its center closer to the other branch. The copy follows that branch even though the item was placed on the first one.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunRow.tsx
- size: design
- cause: text placement infers the branch from global proximity without the item's run distance
- confidence: sure

## A range shrink during a drag leaves the pointer dragging against the old offset
- where: packages/ui/src/components/Along/useRunScroll.ts:186 (scrollDrag)
- scenario: Drag a long curved bar while it is scrolled 120px. Remove items during the press so its maximum offset shrinks to 40px. The displayed offset clamps, but continuing the drag toward the start may travel another 80px before anything moves because the drag still subtracts total travel from the original 120px.
- evidence: read
- severity: medium
- size: function
- cause: range changes clamp the display without rebasing the active drag
- confidence: sure

## Files read

packages/ui/src/components/Along/onRun.module.css
packages/ui/src/components/Along/placeOnRun.ts
packages/ui/src/components/Along/rowRun.ts
packages/ui/src/components/Along/runBend.ts
packages/ui/src/components/Along/runRow.module.css
packages/ui/src/components/Along/runSlots.ts
packages/ui/src/components/Along/runText.module.css
packages/ui/src/components/Along/runText.ts
packages/ui/src/components/Along/useBoxShape.ts
packages/ui/src/components/Along/useItemLengths.ts
packages/ui/src/components/Along/useRowRun.ts
packages/ui/src/components/Along/useRunRow.tsx
packages/ui/src/components/Along/useRunScroll.ts

<!-- done: 13 findings, files read: 13 -->
