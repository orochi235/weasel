# Findings: `ui.components.Bar`

## A reorder on an `overflow="menu"` bar without `keysOf` scrambles the cells folded into More
- where: packages/ui/src/components/Bar/useBarReorder.ts:213 (movedInto)
- scenario: `<Bar overflow="menu" order={order} onReorder={setOrder}>` with keyed children A B C D E, stored order `{'': [E,D,C,B,A]}`, and room for three, so the line is E D C and B, A are in More. Alt+Right on E (or a Cmd-drag past D) builds the new list from the drawn units only and reports `{'': [D,E,C]}`. `resolveOrder` then puts the unlisted A and B at their schema places 0 and 1, so the bar draws A B D E C: the two folded cells jump to the front and E lands fourth. It should give D E C B A. `Bar` has all its children in `lineItems`, folded ones included, but passes none of their keys on when the caller gives no `keysOf`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.tsx, packages/ui/src/components/Bar/useBarReorder.ts, packages/ui/src/components/Bar/useBarReorderKeys.ts
- size: function
- cause: the container's key list defaults to the drawn units, not the bar's own items
- confidence: sure

## A straight bar inside a rotated ancestor measures its cells wrongly and folds them into More
- where: packages/ui/src/components/Bar/useBarOverflow.ts:81 (readLine)
- scenario: `<Bar overflow="menu">` 300px by 28px under an ancestor with `transform: rotate(90deg)`. `getBoundingClientRect().width` is then the bar's height, so `scale` is 28/300, and each cell's "width" is its height divided by that, about 250px. Nearly every cell folds although all of them fit, and `--bar-natural` is set to thousands of px. Any rotation skews the reading. `BarAlong` reads `layoutWidth`, which no transform affects, so the same cells fold correctly on a curve. `useMenuLeast` (packages/ui/src/components/Bar/useMenuLeast.ts:22) reads client rects the same way and reports a wrong least length to the dock.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarOverflow.ts, packages/ui/src/components/Bar/useMenuLeast.ts
- size: function
- cause: lengths read from transformed bounding boxes over a single scale factor
- confidence: sure

## A Cmd-drag on a straight bar under a quarter turn can only drop at the ends
- where: packages/ui/src/components/Bar/BarLine.tsx:49 (BarLine, the `measure` passed to useBarReorder)
- scenario: a horizontal bar with `onReorder` under `transform: rotate(90deg)`. `measure` reads `clientX`, which is the same for every unit's middle, so `gapByMidpoint` answers 0 or the unit count: dragging the first of four onto the second either does nothing or sends it last. The curved bar maps the pointer back through its own box (`positionAt`) and drops correctly under the same transform.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/barLines.ts
- size: function
- cause: the pointer is read on a client axis, not along the bar's own line
- confidence: sure

## A `quantity` field in a bar takes a text input's full intrinsic width
- where: packages/ui/src/components/Bar/BarField.tsx:76 (BarField, case 'quantity')
- scenario: `<BarField kind="quantity" name="Width" value={12} unit="mm" units={['mm','in']} … />`. The `number` case adds `s.number`, which holds the input to 5ch (and, down a side bar, to the bar's width). The `quantity` case has only `s.field`, and the same `UnitField` sets no width of its own in a bar, so the box stands at an `<input>`'s default of about 20 characters and pushes its neighbors off the line or into More. Down a vertical bar it gets none of the number box's side-bar sizing, so it is too wide and turns on its side. `BarField.fixtures.tsx`, "one field of every kind", has no quantity, so neither the stories nor the layout test shows it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarField.tsx, packages/ui/src/components/Bar/Bar.module.css, packages/ui/src/components/Bar/BarField.fixtures.tsx
- size: function
- cause: a new kind added without the number box's bar sizing
- confidence: sure

## A disabled compound leaf's button drops the leaf's `disabledReason`
- where: packages/ui/src/components/Bar/renderBarLeaf.tsx:50 (renderBarLeaf)
- scenario: a schema bar holds a `list`, `map`, `object`, or `union` leaf with `enableIf: { path: 'armed' }` and `disabledReason: 'Arm it first'`, and `armed` is false. The leaf draws as `<BarPopover disabled={disabled}>` with no `disabledReason`, so its button is natively disabled: out of the tab order, with no tooltip. The reason is documented as "read in its tooltip while it is" disabled, and a one-control leaf (through `field`) and an action leaf (through `useLeafAction`) on the same bar both give it.
- evidence: read
- severity: medium
- size: line
- cause: `leaf.disabledReason` not passed to the popover
- confidence: sure

## The More button of a bar disabled for a reason does not say the reason and cannot be focused
- where: packages/ui/src/components/Bar/BarOverflow.tsx:25 (BarOverflow)
- scenario: `<Bar overflow="menu" disabled disabledReason="Locked by Ann">`, squeezed. The kit's rule is that a control disabled with a reason stays focusable and hoverable, and its tooltip and description say why. `BarOverflow` takes only `disabled` from `useDisabled()` and sets React Aria's `isDisabled`, so More is natively disabled and says nothing. With every cell folded, nothing on the bar tells the reason. `BarPopover`, beside it, goes through `useRacHold` and does.
- evidence: read
- severity: low
- size: function
- cause: hold reason ignored, `isDisabled` set directly
- confidence: sure

## A popover opened from a squeezed `fit` bar shows shortened labels, and opening it refits the bar
- where: packages/ui/src/components/Bar/BarPopover.tsx:58 (BarPopover)
- scenario: `<Bar fit>` narrow enough to have stepped its labels down, holding a `BarPopover` whose body has a segmented toggle with `short` forms. React context crosses the portal. `BarPopover` resets the run, the bar marks, and the form, but not the fit scope, so the toggle's `FitLabel`s take the bar's step and read "Al" in a 260px body with room for "Alignment". Those labels also register with the bar's scope, so opening or closing the popover sets the bar back to its full forms to fit again, and a popover label with more forms than any on the line raises the bar's depth.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarPopover.tsx, packages/ui/src/components/FitLabel/FitLabel.tsx
- size: function
- cause: fit context leaks through the popover's portal
- confidence: sure

## `icon={cond && <Icon/>}` with a false condition erases the field's or button's name
- where: packages/ui/src/components/Bar/BarField.tsx:147 (BarLabel)
- scenario: `icon` is a `ReactNode`, so `false` is a declared value and `icon={showGlyph && <Icon … />}` is ordinary JSX. `icon ?? <FitLabel …/>` keeps `false`, so a number box stands with neither glyph nor name. `popAttrs` (packages/ui/src/components/Bar/popFace.tsx:19) tests `icon == null`, so `false` sets `data-icon`, and down a vertical bar a `BarPopover` or `BarMenu` hides its label for a glyph that is not there, leaving a bare caret.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarField.tsx, packages/ui/src/components/Bar/popFace.tsx
- size: line
- cause: null check where React's empty nodes include `false`
- confidence: sure

## A keyboard move that folds the moved control into More announces nothing
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:86 (useBarReorderKeys, the `moves` effect)
- scenario: the case `Bar.foldFocus.test.tsx` sets up: `a`, then a group of three that the line cuts. Alt+Right on `a` moves it past the group and off the line. Focus goes to the More button, but the effect looks for the moved key among the drawn units only, gets `at = -1`, and never sets `announcement`. A screen reader hears "More, button" and nothing about where `a` went. The hook's doc says each move sets `announcement`.
- evidence: read
- severity: low
- size: function
- cause: the landing place is looked up among drawn units only
- confidence: sure

## A straight menu bar does not measure again when only its gap changes
- where: packages/ui/src/components/Bar/useBarOverflow.ts:58 (useBarOverflow, the measuring effect)
- scenario: a host class or a theme attribute on an ancestor changes `--bar-gap` (or the spacing token behind it) from 6px to 16px under an `overflow="menu"` bar whose cells keep their widths. The bar's own width is pinned to `--bar-natural`, so neither it nor any cell resizes and `watchResize` never fires. `room.gap` and `natural` stay at the old gap, and the cells overflow the bar instead of the bar asking for more length or folding. The curved bar watches for this with `watchStyled` in `useRunGap`, "as a theme or density switch does".
- evidence: read
- severity: low
- size: function
- cause: gap read only on a resize, with no style watch
- confidence: likely

## A divided status strip with a menu stays folded in a width that holds everything
- where: packages/ui/src/components/Bar/barFrames.module.css:69 (.footer:has(> [role='separator']))
- scenario: `<Bar framed="status" divided overflow="menu">` with two readouts. With the divider on the line the gap is 8px. Once squeezed to one readout, the divider leaves the line (its lane copy is not a direct child), the `:has()` stops matching, and the gap doubles to 16px. `useBarOverflow` then sums every item, the folded divider included, at 16px, so the strip needs 16px more than it takes. Widened back to a size that held both readouts when mounted, it keeps the second in More, and `--bar-natural` asks the host for the inflated length.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/barFrames.module.css, packages/ui/src/components/Bar/BarLine.tsx
- size: function
- cause: the measured gap depends on what the fold left on the line
- confidence: sure

## A `defaultOpen` menu emptied by a value or registry change never opens again
- where: packages/ui/src/components/Bar/BarMenu.tsx:97 (BarMenu, the useRedrawOnChange callback)
- scenario: a `defaultOpen` `BarMenu` is open, and its last row goes because a value its `showIf` reads changed, or because its only action unregistered. This path calls `trigger.redraw([])`, which closes the menu, and leaves `pending` false, so when the row comes back the menu stays shut. When a `schema` change takes the last row, the effect just above sets `pending` again and the menu reopens at its next row, for the stated reason that the reader did not close it. That reason holds here too.
- evidence: read
- severity: low
- size: line
- cause: two redraw paths, only one of which restores `pending`
- confidence: sure

## An empty-string child becomes an empty cell on the line
- where: packages/ui/src/components/Bar/barItems.tsx:71 (flatChildren)
- scenario: `<Bar divided>{name && <Bar.Readout>{name}</Bar.Readout>}<Bar.Readout>…</Bar.Readout></Bar>` with `name === ''`. React draws nothing for `''`, but `flatChildren` drops only null, undefined, and booleans, so the empty string gets a cell of its own: an extra gap at the start of the line and, with `divided`, a divider with nothing before it.
- evidence: read
- severity: low
- size: line
- cause: `''` not counted among React's empty nodes
- confidence: sure

## Clicking a switch's words on a bar does nothing, while a checkbox's words toggle it
- where: packages/ui/src/components/Bar/BarField.tsx:88 (BarField, case 'boolean', `switch`)
- scenario: `<BarField kind="boolean" control="switch" name="Snap" …/>` beside the same field with `control="checkbox"`. Both draw the control with its name after it. The checkbox sits in a `<label>`, so a click on its name toggles it. The switch's name is a plain `aria-hidden` span outside the `Switch`'s own label, so a click on "Snap" is lost.
- evidence: read
- severity: low
- size: function
- cause: the visible name is not tied to the switch
- confidence: likely

## A curved bar's popover and menu buttons stand taller than the fields beside them
- where: packages/ui/src/components/Bar/BarAlong.module.css:2 (.root)
- scenario: a `Bar` in a curved `Along` holding a number field and a `BarPopover` or `BarMenu`. A straight bar's `.bar` sets `--wzl-field-h`, `--wzl-field-font-size`, `--wzl-select-h`, and `--tb-h` to the small size, so everything on the line stands at 24px. The curved root sets none of them. The number field still gets 24px from `.field`, but the triggers, whose frame reads `--wzl-field-h`, fall back to `--wzl-control-h` at 28px and to the larger font.
- evidence: read
- severity: low
- size: line
- cause: line-wide size properties set only on the straight bar's class
- confidence: likely

## `BarAlong`'s doc says every leaf but an action opens from a button, which it does not
- where: packages/ui/src/components/Bar/BarAlong.tsx:48 (BarAlong)
- scenario: a reader putting a number field on a curved bar is told "Every leaf but an action opens from a button". `BarAlong` draws each item's content as given, and `Bar.along.test.tsx` holds it to that ("on a shape a field sits on the run, as on a straight bar"). `PrefsBar`'s public doc repeats the claim.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarAlong.tsx, packages/ui/src/components/PrefsBar/PrefsBar.tsx
- size: line
- cause: stale doc
- confidence: sure

## `Bar.Item` accepts children beside `rule` and drops them
- where: packages/ui/src/components/Bar/barParts.tsx:58 (BarItemProps)
- scenario: `<Bar.Item id="x" rule><Button>Save</Button></Bar.Item>` type-checks. `drawBarItem` draws the rule alone, so the button never appears and nothing says so. A rule and a cell with content are two variants, and the type should refuse `children` with `rule: true`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/barParts.tsx, packages/ui/src/components/Bar/barItems.tsx
- size: design
- cause: one props type for two variants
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

<!-- done: 17 findings, files read: 39 -->
