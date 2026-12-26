# Findings: ui.components.Bar

## Reordering a folded `overflow="menu"` bar drops the folded cells from the order and moves cells nobody dragged
- where: packages/ui/src/components/Bar/useBarReorder.ts:215 (movedInto), with packages/ui/src/components/Bar/Bar.tsx:105 (keysOf)
- scenario: `<Bar overflow="menu" order={{'': ['d','a','b','c']}} onReorder={setOrder}>` with keyed children a, b, c, d and no `keysOf`; the line has room for `d a`, and b, c are in the More menu. Drag (or Alt+Left) `a` ahead of `d`. The drawn units are only `[d, a]`, so `onReorder` gets `{'': ['a','d']}`. The next render resolves that against a, b, c, d with `'schema'` placement, giving `a b c d`: `d` goes from first on the line to last, inside the menu. It should be `a d b c`. The bar holds every child itself, yet marks none of the folded ones and does not fall back to its own child list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.tsx, packages/ui/src/components/Bar/barItems.tsx, packages/ui/src/components/Bar/useBarReorder.ts, packages/ui/src/components/Bar/useBarReorderKeys.ts
- size: function
- cause: drawn units taken for the whole container though the bar has folded some
- confidence: sure

## Hiding an `overflow="menu"` bar with `display: none` folds every cell and remounts it
- where: packages/ui/src/components/Bar/useBarOverflow.ts:54 (measure / readLine)
- scenario: a straight menu bar of several cells, all fitting, sits in a tab panel or drawer that goes `display: none`. The ResizeObserver reports the bar at 0, `readLine` records every item as 0 long and the room as 0, while the computed gap is still its px. `fitting` sees `(n-1) * gap > 0.5` and keeps none, so every cell moves from the line to the lane, which unmounts and remounts it: uncontrolled values, half-typed drafts and component state are lost, and lost again as it is shown and unfolds. `--bar-natural` also becomes just the frame and gaps. A bar with no layout box should keep its last measurement.
- evidence: read
- severity: medium
- size: line
- cause: no check for a missing layout box before recording lengths
- confidence: sure

## A straight menu bar misreads its cells' lengths under a rotated ancestor, so it folds cells that fit
- where: packages/ui/src/components/Bar/useBarOverflow.ts:85 (readLine, `along`)
- scenario: a 300x28 bar with 50x24 cells inside `transform: rotate(30deg)`. The bar's bounding box is 273.8 wide, so `scale` is 0.913; a cell's box is 55.3 wide and reads as 60.6 rather than 50. Cells fold though they fit, and `--bar-natural` asks for too much length. At 90 degrees the axes swap and lengths are nonsense. This also happens to a straight bar nested in a cell of a curved bar, which is tipped. Curved bars measure with the untransformed `layoutWidth` and are right.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarOverflow.ts, packages/ui/src/components/Bar/useMenuLeast.ts
- size: function
- cause: ratio of bounding boxes used as a scale, which holds only without rotation
- confidence: sure

## A Cmd-drag on a straight bar reads raw client x or y, so it reorders wrongly under rotation
- where: packages/ui/src/components/Bar/BarLine.tsx:48 (BarLine, `measure`)
- scenario: a horizontal reorderable bar inside `transform: rotate(90deg)`. All its units have the same `clientX`, and dragging along the bar changes only `clientY`, so the pointer's position never passes one middle after another: the drop gap is either 0 or the end, picked by sideways jitter. A curved bar maps the pointer into its own box through `positionAt`/`boxPoint` and is tested at 90 degrees; the straight one is not mapped at all.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/barLines.ts
- size: function
- cause: screen coordinates used as positions along the bar
- confidence: sure

## A disabled compound leaf in a bar does not say why
- where: packages/ui/src/components/Bar/renderBarLeaf.tsx:51 (renderBarLeaf)
- scenario: a list, map, object or union leaf with `enableIf` failing and `disabledReason: 'Arm it first'` in a `PrefsBar`. The leaf draws as `<BarPopover disabled>` with no `disabledReason`, so its button is natively disabled, out of the tab order, and has no tooltip or description. A one-control field and an action leaf in the same bar pass `leaf.disabledReason` on and stay reachable with it, as the leaf's row in a form does.
- evidence: read
- severity: medium
- size: line
- cause: `disabledReason` not forwarded to BarPopover
- confidence: sure

## A bar along a curve never sets the bar's control heights, so its controls stand at mixed heights and `size="sm"` misses action buttons
- where: packages/ui/src/components/Bar/BarAlong.tsx:126 (BarAlong)
- scenario: `Bar.module.css`'s `.bar` sets `--wzl-field-h`, `--wzl-field-font-size`, `--wzl-select-h` and `--tb-h` for everything on the line; the curved root has only `BarAlong.module.css`'s `.root`, which sets none. The same children that stand at 24px on a straight bar then draw an `ActionButton` at `--wzl-tb-height` (32px), a `BarPopover` or `BarMenu` button at 28px in the larger font, and a `BarField` at 24px. With `size="sm"`, `.sm` changes only `--wzl-control-h*`, so the action buttons stay 32px, against "the control height drops with them".
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarAlong.module.css
- size: line
- cause: line-wide custom properties declared only on the straight bar's class
- confidence: likely

## A divided status strip that folds changes its own gap, so it stays folded at widths where it fits
- where: packages/ui/src/components/Bar/barFrames.module.css:74 (.footer:has)
- scenario: `<Bar framed="status" divided overflow="menu">` with two 100px readouts. With a divider on the line the gap is 8px and everything takes 217px; once folded to one readout there is no direct separator child, the gap doubles to 16px, and the fold is computed as 233px. Shrunk from wide to 225px of content room it shows both; grown from narrow to 225px it shows one and the More button. `--bar-natural` is overstated the same way while folded.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/barFrames.module.css, packages/ui/src/components/Bar/BarLine.tsx
- size: function
- cause: gap depends on whether a divider survived the fold it is used to compute
- confidence: sure

## Moving a run with Shift+Alt+arrow announces the name of its first control, not the run
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:166 (onKeyDownCapture)
- scenario: a reorderable `PrefsBar` with a `section` "Marks" holding Ligatures and Kerning. Shift+Alt+Right on Kerning moves the whole section, and the live region says "Ligatures, 2 of 4". `nameOf` reads only the first element of the moved unit, whose elements are the section's separate cells, so a screen-reader user hears that one control moved, and not the one they are on.
- evidence: read
- severity: low
- size: function
- cause: a multi-element unit named by its first element
- confidence: sure

## A keyed move that folds the moved cell into the More menu announces nothing
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:91 (useBarReorderKeys)
- scenario: an `overflow="menu"` bar where Alt+Right swaps a cell with a wider neighbor and so pushes the moved cell into the menu. Focus goes to More, but the moved key is not among the drawn units, `at` is -1, and the live region keeps its old text or stays empty. The hook says each move sets `announcement`. The "of m" total also counts only the cells drawn on the line, so the same cell is "2 of 3" or "2 of 6" by the bar's width.
- evidence: read
- severity: low
- size: function
- cause: position read from drawn units rather than the container's order
- confidence: sure

## A `BarMenu` with `defaultOpen` opens again from the hidden lane whenever its bar folds it
- where: packages/ui/src/components/Bar/BarOverflow.tsx:45 (BarLane), with packages/ui/src/components/Bar/BarMenu.tsx:66 (BarMenu)
- scenario: `<Bar overflow="menu">` with `<BarMenu defaultOpen>` as a late child. When the room shrinks and the cell folds, the lane mounts a second instance to be measured, its `pending` starts true, and it opens its menu in a portal, which the lane's `inert` and `visibility: hidden` do not cover, at the invisible button's place. It opens even where the reader had already closed the menu, and again on each refold.
- evidence: read
- severity: low
- size: function
- cause: measuring copies are live components that run mount effects
- confidence: likely

## A `defaultOpen` menu emptied by its values or by the action registry does not open again, though one emptied by its schema does
- where: packages/ui/src/components/Bar/BarMenu.tsx:82 (BarMenu)
- scenario: an open `defaultOpen` BarMenu with one row under `showIf: visible`. New `values` hide the row: `useRedrawOnChange`'s callback redraws with no rows and closes the menu without setting `pending` again, so when the row returns the menu stays shut. The same rows leaving through a new `schema` go through `redrawn`, which does set `pending`. The ruling of 2026-12-23 (scour fix 1362) is that a menu whose last row an edit takes away opens again at its next row.
- evidence: read
- severity: low
- size: line
- cause: two redraw paths, one of which skips the reset of `pending`
- confidence: sure

## An open `BarMenu` keeps calling an old `onChange`
- where: packages/ui/src/components/Bar/BarMenu.tsx:63 (BarMenu)
- scenario: a menu with a constant `schema` and a stable `values` function, given `onChange={(p, v) => save(docId, p, v)}`. While the menu is open the host switches `docId`. The rows were resolved with the previous `write`, and neither redraw effect depends on `onChange`, so the next pick saves to the old document. Only the write after that, once a write has redrawn the rows, uses the new one.
- evidence: read
- severity: low
- size: line
- cause: `onChange` closed over at resolve time rather than read when called
- confidence: sure

## The band's 4px scrollbar rules do nothing in current Chrome
- where: packages/ui/src/components/Bar/barFrames.module.css:47 (.band::-webkit-scrollbar)
- scenario: a `framed="band"` bar that overflows, on a platform with classic scrollbars. A band that scrolls always carries `.scrollStrip`, which sets `scrollbar-width: thin`; since Chrome 121 a non-auto `scrollbar-width` overrides `::-webkit-scrollbar`, so the 4px height and the thumb styling are ignored and the wider "thin" scrollbar takes its height inside the box, off-centering the row as the comment says the rule prevents.
- evidence: read
- severity: low
- size: line
- cause: standard and prefixed scrollbar styling set on one element
- confidence: likely

## `BarAlong` says every leaf but an action opens from a button, and none does for being on a curve
- where: packages/ui/src/components/Bar/BarAlong.tsx:47 (BarAlong doc comment)
- scenario: a number, enum or flag leaf in a bar inside a curved `Along`. The doc promises a button that opens it; `BarField` and `renderBarLeaf` never look at the run's shape, and `BarAlong` hides it from them with a fresh `RunScope`, so the box or select is drawn inline and tipped along the curve. `PrefsBar`'s doc repeats the claim.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarAlong.tsx, packages/ui/src/components/PrefsBar/PrefsBar.tsx
- size: line
- cause: doc left behind by a change of behavior
- confidence: sure

## Files read

- packages/ui/src/components/Bar/Bar.module.css
- packages/ui/src/components/Bar/Bar.overflow.stories.module.css
- packages/ui/src/components/Bar/Bar.overflow.stories.tsx
- packages/ui/src/components/Bar/Bar.stories.module.css
- packages/ui/src/components/Bar/Bar.stories.tsx
- packages/ui/src/components/Bar/Bar.tsx
- packages/ui/src/components/Bar/BarAlong.module.css
- packages/ui/src/components/Bar/BarAlong.tsx
- packages/ui/src/components/Bar/BarField.fixtures.tsx
- packages/ui/src/components/Bar/BarField.stories.tsx
- packages/ui/src/components/Bar/BarField.tsx
- packages/ui/src/components/Bar/BarLine.tsx
- packages/ui/src/components/Bar/BarMenu.stories.tsx
- packages/ui/src/components/Bar/BarMenu.tsx
- packages/ui/src/components/Bar/BarOverflow.tsx
- packages/ui/src/components/Bar/BarPopover.stories.tsx
- packages/ui/src/components/Bar/BarPopover.tsx
- packages/ui/src/components/Bar/barFrames.module.css
- packages/ui/src/components/Bar/barItems.tsx
- packages/ui/src/components/Bar/barLabel.module.css
- packages/ui/src/components/Bar/barLeadHandle.tsx
- packages/ui/src/components/Bar/barLines.ts
- packages/ui/src/components/Bar/barMarks.ts
- packages/ui/src/components/Bar/barMenuRoot.ts
- packages/ui/src/components/Bar/barOrder.ts
- packages/ui/src/components/Bar/barParts.module.css
- packages/ui/src/components/Bar/barParts.tsx
- packages/ui/src/components/Bar/barSide.ts
- packages/ui/src/components/Bar/barTurn.module.css
- packages/ui/src/components/Bar/index.ts
- packages/ui/src/components/Bar/popFace.tsx
- packages/ui/src/components/Bar/renderBarLeaf.tsx
- packages/ui/src/components/Bar/useBarFold.ts
- packages/ui/src/components/Bar/useBarOverflow.ts
- packages/ui/src/components/Bar/useBarReorder.ts
- packages/ui/src/components/Bar/useBarReorderKeys.ts
- packages/ui/src/components/Bar/useMenuLeast.ts
- packages/ui/src/components/Bar/useRedrawOnChange.ts
- packages/ui/src/components/Bar/useTurnToFit.ts

<!-- done: 14 findings, files read: 39 -->
