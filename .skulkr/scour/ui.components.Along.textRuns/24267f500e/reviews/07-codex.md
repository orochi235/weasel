## Mixed percentage and length gaps measure as zero
- where: packages/ui/src/components/Along/useItemLengths.ts:126 (gapPx)
- scenario: Style an Along Bar with column-gap: calc(10% + 4px). The computed value retains the mixed calc expression, which cssPx parses as zero. The row packs items with no gap and underestimates the space it needs, whereas the straight CSS layout resolves the expression against the content box.
- evidence: read
- severity: medium
- size: function
- cause: parsing computed CSS as a leading number
- confidence: sure

## CSS direction changes leave the run reading in the old direction
- where: packages/ui/src/components/Along/useRowRun.ts:34 (dirChangesIn)
- scenario: A parent toggles a class setting direction: rtl on a memoized Tabs subtree without changing its size or committing the tab list. The browser switches the tab list's computed direction, but the run still places the first tab on its LTR end until a later commit. The same switch via a dir attribute updates the run.
- evidence: read
- severity: medium
- size: function
- cause: direction watcher observes only dir attributes
- confidence: sure

## A small overflow can collapse an end item's spacing
- where: packages/ui/src/components/Along/useRunRow.tsx:78 (useRunRow)
- scenario: An arc row in default scroll mode overflows by 8 px and has a 2 px final item after a gap. The row does not scroll or fade, but the last item's center falls beyond the endpoint and hold clamps its placement to the endpoint. Its reported center remains beyond it. The unscrolled, centered row should draw the full sequence at its measured spacing.
- evidence: read
- severity: low
- size: line
- cause: hold placement selected for rows that do not scroll
- confidence: sure

## Tangent-extended labels are redrawn back on the curve
- where: packages/ui/src/components/Along/runText.ts:254 (lay)
- scenario: Give a curved Jog or a menu-overflow Bar an item centered beyond the end of its arc. The row places the item's box along the end tangent, but the label projects back to the extended arc and follows it. The visible text can leave its own button and overlap other items while its accessible text remains in the button.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunRow.tsx
- size: design
- cause: text path ignores the row's past-end placement mode
- confidence: sure

## A copied label can lose its inherited text transform
- where: packages/ui/src/components/Along/runText.ts:273 (lay)
- scenario: Style an Along tab label with text-transform: uppercase. The HTML label's range measures the rendered capital letters, but the SVG textPath is populated with the original lowercase text and SVG text layout does not apply CSS text-transform in browsers such as Chromium. Its visible lettering and measured layout disagree.
- evidence: read
- severity: low
- size: function
- cause: raw text copied across HTML and SVG text layout
- confidence: likely

## A selected label keeps its normal glyph color
- where: packages/ui/src/components/Along/runText.ts:198 (make)
- scenario: Select a selectable curved label whose stylesheet sets a contrasting ::selection foreground. The HTML text has the selection, but the visible text in the aria-hidden SVG does not. The visible glyphs retain their normal color against the selection background and can become unreadable.
- evidence: read
- severity: low
- size: design
- cause: SVG copy does not track the source selection
- confidence: sure

## Moving focus between descendants of a wide item scrolls it back and forth
- where: packages/ui/src/components/Along/useRunScroll.ts:140 (reveal)
- scenario: A Bar item with several focusable controls is wider than its scrollable run, for example after narrowing the box. At the item's leading edge, focus moving into a control makes reveal align its trailing edge. On the next focus within the same item, its leading edge is past the start, so reveal aligns that edge instead. It can scroll the newly focused control off the run.
- evidence: read
- severity: medium
- size: function
- cause: whole-item reveal alternates edges for an item too wide to fit
- confidence: sure

## An outer row can redraw a nested row's labels on the outer track
- where: packages/ui/src/components/Along/runText.ts:94 (bendText)
- scenario: Put an Along control in a wrapper under another Along row's root, outside any outer item, such as a nested slot host in a non-slot child. The inner items match the outer root's query and have no outer item ancestor. Both hooks copy the same text, with one copy following the wrong track. Dropping either copy can also unhide the original while the other remains.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunRow.tsx
- size: design
- cause: item ancestry used as a substitute for row ownership
- confidence: sure

## The slot host keeps stale ownership when a nested host marker changes
- where: packages/ui/src/components/Along/runSlots.ts:143 (useRunSlotHost)
- scenario: A descendant toggles data-run-host in its own commit, keeping its slot elements mounted and their border boxes unchanged. The ancestor's slotItems query now returns a different set, but neither the slot mutation filter nor the size observer triggers a rescan. The ancestor continues publishing places for slots that the nested host now owns, or omits slots the nested host relinquished.
- evidence: read
- severity: low
- size: line
- cause: observer omits the attribute that determines slot ownership
- confidence: sure

## Text redraw stays subscribed to the first root when the ref changes targets
- where: packages/ui/src/components/Along/runText.ts:58 (useRunText)
- scenario: A caller preserves a row hook and its ref while replacing the keyed root element. The commit draws the new root once. Later, a tab label changes in its own commit under that new element. The observer is still on the detached old root, so the copy shows the previous label until the row renders again.
- evidence: read
- severity: medium
- size: function
- cause: observer lifetime follows ref identity instead of the mounted element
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

<!-- done: 10 findings, files read: 13 -->
