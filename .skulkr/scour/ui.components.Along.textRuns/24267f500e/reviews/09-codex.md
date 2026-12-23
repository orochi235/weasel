## Focus reveal leaves opposite edges of an oversized item on successive calls
- where: packages/ui/src/components/Along/useRunScroll.ts:143 (useRunScroll)
- scenario: A 140px control on a 100px run has both edges clipped at an intermediate offset. Revealing it first aligns its start. Revealing the same still-focused control again aligns its end, and another reveal aligns its start again. Revealing an already maximally visible control should leave it in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edge correction assumes the item fits
- confidence: sure

## A centered overflow item and its label use different continuations
- where: packages/ui/src/components/Along/runText.ts:254 (lay)
- scenario: A wide Bar using menu overflow or a Jog on a short arc can have an outer item's center past the arc end. The item extends straight from the end tangent, but its glyphs are projected back onto the extended circle. The glyphs can leave their control instead of following the tangent where the control is drawn.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunRow.tsx
- size: function
- cause: text always follows the underlying shape
- confidence: sure

## Wrapped labels lose preserved spaces
- where: packages/ui/src/components/Along/runText.ts:167 (linesIn)
- scenario: A label styled with white-space pre-wrap contains two indented lines. The browser gives the text node multiple client rects, and each line's trim removes the visible indentation and measures a smaller range. Its bent text no longer preserves the line's spacing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional trimming of laid-out lines
- confidence: sure

## Size-only layout changes can leave bent text at its previous baseline
- where: packages/ui/src/components/Along/runText.ts:58 (useRunText)
- scenario: A fixed-size curved control contains a label whose vertical position changes through a container query when the surrounding container resizes. If the row uses a fixed track, the items retain their measured widths, and there is no row commit, the draw sees neither a DOM mutation nor a font event. The label's source moves and its visible SVG remains at the old baseline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redraw triggers omit layout changes without DOM mutations
- confidence: likely

## A mixed percentage and length gap collapses to zero
- where: packages/ui/src/components/Along/useItemLengths.ts:129 (gapPx)
- scenario: A curved Bar sets its supported --bar-gap custom property to calc(4px + 5%). The computed column-gap retains the calc expression because the percentage is unresolved. The plain-number parser reads zero, so the curved controls touch while the straight row gets a positive gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unresolved calc is parsed as a plain number
- confidence: sure

## A scroll drag stays captured after the row stops overflowing
- where: packages/ui/src/components/Along/useRunScroll.ts:193 (scrollDrag)
- scenario: During a captured drag on a curved bar, resize it so its run fits all the items. The hook removes the scroll drag from the offered drags, but the existing run has no live predicate. The drag dispatcher therefore keeps the active run and its root pointer capture until release. The old run can also start moving the bar again if it overflows before release.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: active drag never checks whether scrolling is still enabled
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

<!-- done: 6 findings, files read: 13 -->
