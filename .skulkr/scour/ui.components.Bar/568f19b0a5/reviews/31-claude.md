## With `overflow="menu"` and no `keysOf`, a reorder drops the folded cells from the order, so they jump to other places
- where: packages/ui/src/components/Bar/useBarReorder.ts:215 (movedInto)
- scenario: `<Bar overflow="menu" order={{'': ['e','d','c','b','a']}} onReorder>` with children keyed a, b, c, d, e, and room for three: the line shows e d c and the More menu holds b a. Alt+Left on `c` (or a Cmd-drag of it) reports `{'': ['e','c','d']}`, since folded items carry no unit marks and `keys` falls back to the drawn `units`. Drawing that order puts the unlisted a and b back at their child indices 0 and 1, so the bar becomes a b e c d: the two folded cells jump to the front and the moved cell folds. It should report `['e','c','d','b','a']`. The bar has every one of these children in `items`, so a folded child is not one it "does not draw"; only a caller that passes `keysOf` (PrefsBar does) is spared.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.tsx, packages/ui/src/components/Bar/barOrder.ts, packages/ui/src/components/Bar/useBarReorder.ts, packages/ui/src/components/Bar/useBarReorderKeys.ts
- size: function
- cause: whole list taken from marked DOM units, which leave out folded items
- confidence: sure

## A keyboard reorder toward the start of a scrolling bar can leave the focused cell out of view
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:104 (useBarReorderKeys, refocus effect)
- scenario: a curved bar in `'scroll'` mode, or a framed straight bar that scrolls, scrolled so that focused cell F sits at the visible start with E just before it, off the run. Alt+Left moves F before E. React keeps F's node in place and moves E's, so F never loses focus, `focusIsNowhere(found)` is false, no `focus()` runs, and no focus event fires. On a curve F lands past the run's start, drawn at opacity 0 and ignoring pointers; on a straight strip it lies scrolled off. Pressing again moves it further out of sight. Alt+Right usually does reveal the cell, because there React moves the focused node and it is focused again. `useRunRow` returns `reveal` "for one that moved along the row focused", and SwatchRings uses it, but BarAlong never does.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarReorderKeys.ts, packages/ui/src/components/Bar/BarAlong.tsx, packages/ui/src/components/Bar/BarLine.tsx
- size: function
- cause: scrolling into view relies on a focus event that a kept focus never raises
- confidence: likely

## A number or quantity field's name dims as if disabled when its value reaches a bound
- where: packages/ui/src/components/Bar/Bar.module.css:222 (`.field:has(:disabled, [data-disabled]) > :is(.label, .after)`)
- scenario: `<BarField kind="number" name="Size" steppers min={1} value={1} …>`: the down stepper is natively `disabled` at the minimum (`off.ArrowDown = disabled || atMin` in NumberField/Steppers.tsx), so `:has(:disabled)` matches and "Size" drops to 50% opacity with the disabled filter, though the field is live. The same happens at `max`. The label should dim only while the field itself is held.
- evidence: read
- severity: medium
- size: line
- cause: `:has(:disabled)` matches a sub-control disabled for its own reason
- confidence: sure

## A vertical `wrap` bar cannot be wider than one column, so its second line spills out or is clipped
- where: packages/ui/src/components/Bar/Bar.module.css:30 (`.bar[data-orientation='vertical']`)
- scenario: `<Bar orientation="vertical" wrap framed="band">` with more cells than its host's height. `.wrap` lets the column wrap, but `max-inline-size: var(--bar-side-max)` holds the bar to one control plus its margins, so the second column lies outside the box. With `framed="band"`, `.band.scrollStrip[data-orientation='vertical']` sets `overflow-x: hidden`, so those controls are cut off with no scrollbar to reach them. Unframed, they are drawn over whatever is beside the bar. `wrap` is documented as running cells onto a second line rather than overflowing, and `barLines.ts` explicitly handles a wrapped column.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.module.css, packages/ui/src/components/Bar/barFrames.module.css
- size: function
- cause: one-column width cap also applied to a wrapping column
- confidence: likely

## An `icon` of `false` leaves a field with no name and a vertical bar button blank
- where: packages/ui/src/components/Bar/popFace.tsx:19 (popAttrs)
- scenario: `icon` is a `ReactNode`, so `icon={hasIcon && <Icon … />}` passes `false`. `popAttrs` tests only `icon == null`, so it sets `data-icon`; down a vertical bar the stylesheet then hides `.popLabel` in favor of a glyph that is not there, and a `BarPopover` or `BarMenu` button shows only its caret. `BarLabel` has the same test (`icon ?? <FitLabel …>`, BarField.tsx:147), so a `BarField` number or text box given `icon={false}` shows no name in any orientation. Both should fall back to the name.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/popFace.tsx, packages/ui/src/components/Bar/BarField.tsx
- size: line
- cause: nullish check on a ReactNode that may be `false`
- confidence: sure

## A `defaultOpen` BarMenu emptied by its values or its actions never opens again, though one emptied by its schema does
- where: packages/ui/src/components/Bar/BarMenu.tsx:82 (BarMenu, `useRedrawOnChange` callback)
- scenario: a `defaultOpen` menu is open on one row whose `showIf` reads `visible`. The host passes `values` where `visible` is false: the callback redraws with no rows, which closes the menu, but only `redrawn` (line 78, run for a new `schema` or `over`) sets `pending` again. When `visible` turns true the menu stays shut. The same happens when the only row's action unregisters and a later one registers. The prop's doc says a menu with no rows waits for its first, and the 2026-12-23 ruling in docs/unruled.md is that a menu whose last row an edit takes away opens again at its next row.
- evidence: read
- severity: low
- size: line
- cause: two redraw paths, only one of which sets `pending` again
- confidence: sure

## `fit` does nothing lasting on a bar with `overflow="menu"`: cells fold while their labels stay long
- where: packages/ui/src/components/Bar/BarLine.tsx:47 (BarLine; also BarAlong.tsx:101)
- scenario: `<Bar fit overflow="menu">` whose cells hold `FitLabel`s, in a room that would hold every cell at the shorter forms but not at the full ones. The fold is worked out from the lengths at the forms now shown and takes cells off the line until it no longer overflows, so the fit scope sees no overflow and has no reason to step. A step taken before the fold settles is undone: moving cells between the line and the lane changes the bar's child list, which the scope's MutationObserver answers by going back to the full forms. The bar ends with full labels and cells in the More menu. `fit` is typed and documented without excluding `'menu'`, so its labels should shorten before cells fold.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/BarAlong.tsx, packages/ui/src/components/Bar/useBarFold.ts
- size: design
- cause: folding removes the overflow that the fit scope steps on
- confidence: likely

## A `framed="segmented"` bar too long for its room does not scroll: its cells run out past its border
- where: packages/ui/src/components/Bar/BarLine.tsx:75 (BarLine)
- scenario: `<Bar framed="segmented">` with ten buttons in a 150px host and the default `overflow="scroll"`. `f.scrollStrip` goes only on `framed === true` and `'band'`, while `:where(.segmented)` caps the strip at `max-inline-size: 100%` with no `overflow` set, so the border stops at 150px and the remaining `flex: none` buttons are drawn past it, over what is beside the bar. The `overflow` prop says `'scroll'` keeps every cell on the line, "which a framed bar scrolls".
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/barFrames.module.css
- size: line
- cause: segmented frame left out of the scroll strip condition
- confidence: likely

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

<!-- done: 8 findings, files read: 39 -->
