## Slot ownership changes can leave the old host's layout in place
- where: packages/ui/src/components/Along/runSlots.ts:143 (useRunSlotHost)
- scenario: A descendant renders its own root with data-run-host conditionally on an existing element. Its existing slots keep their keys and sizes. The outer host's slotItems would now exclude them, but the observer ignores RUN_HOST changes, so the outer host still budgets space for those slots until a separate update.
- evidence: read
- severity: low
- size: line
- cause: ownership marker omitted from mutation filter
- confidence: sure

## Bent labels lose CSS text transformations
- where: packages/ui/src/components/Along/runText.ts:274 (lay)
- scenario: A curved tab label styled with text-transform: uppercase displays mixed case after bending. The range measures the transformed HTML, but the SVG text path receives the original string and SVG text layout does not apply the HTML text transformation. The visible copy must match the glyphs it replaces.
- evidence: read
- severity: medium
- size: function
- cause: source text reused as rendered text
- confidence: likely

## Bent text can stay detached after its parent replaces its children
- where: packages/ui/src/components/Along/runText.ts:105 (bendText)
- scenario: A rich label updates by moving an existing Text node out of its parent, clearing the element, and putting the same node back before the observer callback. Its copy span was removed, but the cached Bend still names the same parent. The redraw reuses the detached span and hides the live label again, leaving the text invisible.
- evidence: read
- severity: low
- size: line
- cause: cache checks parent identity only
- confidence: sure

## Curved text does not redraw when a label's layout changes without a DOM mutation
- where: packages/ui/src/components/Along/runText.ts:57 (useRunText)
- scenario: A fixed-size run item has a two-line label whose line-height changes on hover through CSS. Its outer box stays the same size and the row does not commit. The original glyph baselines move, while the copied SVG paths retain the prior line positions. The same stale geometry can arise when a media query changes an internal text indent.
- evidence: read
- severity: medium
- size: design
- cause: redraw triggers omit CSS-only text layout changes
- confidence: sure

## Bent glyph placement uses the run item's rotation for every descendant
- where: packages/ui/src/components/Along/runText.ts:113 (bendText)
- scenario: A curved item contains a visible label span with its own rotate or scale transform. The overlay lives inside the transformed label, but lay only inverts the item rotation. The descendant transform is applied again to geometry derived from the already transformed range, moving the visible text away from its label and off the intended curve.
- evidence: read
- severity: medium
- size: design
- cause: incomplete local-to-run transform
- confidence: sure

## A row can draw a nested row's text a second time
- where: packages/ui/src/components/Along/runText.ts:94 (bendText)
- scenario: A nested curved row sits in an unplaced wrapper under an outer slot host, alongside the outer host's placed slots. Both hooks find the inner row's item class, and the outer hook's check only excludes items inside another placed item. Both draw copies for the inner labels, including copies projected onto the outer curve. Text ownership should follow the row boundary even when no outer item encloses the nested row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunRow.tsx
- size: design
- cause: item ancestry substituted for row ownership
- confidence: sure

## A calculated percentage gap becomes zero on a curved row
- where: packages/ui/src/components/Along/useItemLengths.ts:129 (gapPx)
- scenario: Set column-gap to calc(5% + 4px) on a curved bar with a 200px content box. The computed style retains a calc expression because the percentage is unresolved. It fails the percent suffix check and cssPx parses the leading calc token as zero. The row packs items without the 14px gap and can incorrectly decide that scrolling is unnecessary.
- evidence: read
- severity: medium
- size: function
- cause: computed gap parsed as a bare number or percentage
- confidence: sure

## A rotated row interprets horizontal wheel movement in its local direction
- where: packages/ui/src/components/Along/useRunScroll.ts:116 (useRunScroll)
- scenario: Rotate an overflowing curved bar 180 degrees through an ancestor. Its reading end now appears to the left of its start, while screenDirection still sees the original local endpoint order. Horizontal wheel input scrolls opposite the displayed order even though the same row maps drag input through its SVG screen matrix.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/rowRun.ts
- size: function
- cause: local endpoint order used as screen order
- confidence: sure

## A new slot can make focus reveal scroll to a different item
- where: packages/ui/src/components/Along/useRunScroll.ts:135 (useRunScroll)
- scenario: Insert a slot before existing tabs and focus it in the child's commit, such as when opening a new page. The focus handler enumerates the newly committed DOM order, while the spots and lengths still describe the host's previous seen.keys. The new tab can therefore reveal the old tab at its index, or do nothing when appended. The later slot measurement updates placement without replaying that focus event.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/runSlots.ts, packages/ui/src/components/Along/useRunRow.tsx
- size: design
- cause: live DOM indices paired with committed placement arrays
- confidence: sure

## A retained row loses text observation when its root is replaced
- where: packages/ui/src/components/Along/runText.ts:72 (useRunText)
- scenario: A curved Bar changes its status role, switching its root between div and footer while retaining BarAlong and its root ref. The layout effect draws the new root once, but the mutation observer is still attached to the detached root because the ref object did not change. Later child-only label edits on the replacement root leave its copies stale.
- evidence: read
- severity: medium
- size: function
- cause: observer lifetime keyed by ref identity
- confidence: sure

## Centered arc overflow reports the inside of a bend the item never follows
- where: packages/ui/src/components/Along/runBend.ts:23 (insideOf)
- scenario: A centered overflow places an item's center just past the end of a shallow lower arc. useRunRow draws the item on the straight tangent with the endpoint's angle, but the slot metadata asks insideOf for the extended arc's curvature and upright turn. Since that arc bends toward the item's up, the slot reports top where the drawn straight extension should default to bottom.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Along/runSlots.ts, packages/ui/src/components/Along/useRunRow.tsx
- size: function
- cause: inside metadata uses different past-end geometry than placement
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

<!-- done: 11 findings, files read: 13 -->
