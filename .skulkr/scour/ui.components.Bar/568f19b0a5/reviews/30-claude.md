# Findings: ui.components.Bar

## A reorder on a bar with cells folded into More drops the folded cells from the order, so they jump places
- where: packages/ui/src/components/Bar/useBarReorder.ts:214 (movedInto)
- scenario: `<Bar overflow="menu" order={{'': ['D','A','B','C']}} onReorder>` with children A, B, C, D, no `keysOf`, and C folded into More. The units drawn are D, A, B. Dragging B to the front (or Alt+Left twice) reports `{'': ['B','D','A']}`, with C missing. `orderUnits` then puts the unlisted C at its place among the children (index 2), giving B, D, C, A: C leaves the menu for the line and A is pushed behind it. It should be B, D, A, C. The bar knows its folded items (`fold.rest`), but only marked, drawn units reach the list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.tsx, packages/ui/src/components/Bar/useBarReorder.ts, packages/ui/src/components/Bar/useBarReorderKeys.ts
- size: function
- cause: without `keysOf` the whole list is taken from drawn units, which leave out folded ones
- confidence: sure

## `wrap` on a vertical bar puts its second column outside the bar's box
- where: packages/ui/src/components/Bar/Bar.module.css:25 (.bar[data-orientation='vertical'])
- scenario: `<Bar orientation="vertical" wrap framed>` in a host too short for its cells. `.wrap` sets `flex-wrap: wrap` and the strip is held to `max-block-size: 100%`, so cells take a second column, but `max-inline-size: var(--bar-side-max)` still caps the bar at one control's width. The second column lies past the frame, and since `.scrollStrip` makes the other axis `auto`, it is hidden behind a sideways scroll. `wrap` is documented as running onto a second line rather than overflowing, and `wrappedPosition` supports wrapped columns.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.module.css, packages/ui/src/components/Bar/barFrames.module.css
- size: line
- cause: one-column width cap applied to a wrapping column
- confidence: likely

## A vertical bar's text lead is laid across the bar and overflows it
- where: packages/ui/src/components/Bar/BarLine.tsx:56 (BarLine)
- scenario: `<Bar orientation="vertical" label="Document" lead="label" framed>`, or such a bar as a movable `ToolbarDock` bar in a left dock. The bar is capped at a control's width (`--bar-side-max`), but `.lead` has no vertical rule: the nowrap uppercase name stays horizontal, wider than the strip, so it spills out, or on a framed strip is clipped behind a sideways scrollbar. Fields and popover buttons turn to read along the bar; the lead does not, and it is the dock's drag handle.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.module.css
- size: line
- cause: no vertical form for `.lead`
- confidence: likely

## A `label` leaf in a vertical bar is laid across it and overflows
- where: packages/ui/src/components/Bar/renderBarLeaf.tsx:47 (renderBarLeaf)
- scenario: a `PrefsBar` with `orientation="vertical"` holding `{ kind: 'label', name: 'Alignment' }`. The leaf draws as a bare `.words` span with `white-space: nowrap`, no `data-orientation`, and no `useTurnToFit`, so words wider than the side bar's cap run past both edges of the strip, where every value field too wide for it turns.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/renderBarLeaf.tsx, packages/ui/src/components/Bar/Bar.module.css
- size: function
- cause: the words leaf skips the turn-to-fit path
- confidence: likely

## A `BarMenu` held disabled for a reason never says the reason
- where: packages/ui/src/components/Bar/BarMenu.tsx:61 (BarMenu)
- scenario: `<Bar disabled disabledReason="Locked while running">` (or a `Disabled reason` scope) around a `BarMenu`. It keeps only `useDisabled().disabled`, so its button is focusable with `aria-disabled` but has neither a tooltip nor a description giving the reason; its tooltip still shows only `description`. `BarPopover` beside it tells the reason through `useRacHold`, as `DisableableProps` promises. With no reason at all, it also stays in the tab order, where the contract says it is natively disabled.
- evidence: read
- severity: medium
- size: function
- cause: hold's reason discarded
- confidence: sure

## The More button of a bar disabled for a reason is natively disabled and gives no reason
- where: packages/ui/src/components/Bar/BarOverflow.tsx:22 (BarOverflow)
- scenario: `<Bar overflow="menu" disabled disabledReason="Locked">` squeezed so some cells fold. The cells on the line stay focusable and tell "Locked", while the More button takes `isDisabled` from `useDisabled().disabled` alone: it leaves the tab order, shows no tooltip, and the reason is dropped, though a disabled control given a reason stays focusable and says it.
- evidence: read
- severity: low
- size: function
- cause: hold's reason discarded
- confidence: sure

## A disabled compound leaf in a bar drops its `disabledReason`
- where: packages/ui/src/components/Bar/renderBarLeaf.tsx:51 (renderBarLeaf)
- scenario: a compound leaf with `enableIf` failing and `disabledReason: 'Arm it first'` in a `PrefsBar`. The `BarPopover` gets `disabled` but not `leaf.disabledReason`, so its button is natively disabled, cannot be focused, and says nothing. The same leaf as a row in the bar's popover passes `disabledReason={leaf.disabledReason}`, and `BarField`'s text-area popover passes its reason too.
- evidence: read
- severity: medium
- size: line
- cause: option not forwarded
- confidence: sure

## A `defaultOpen` `BarMenu` that folds opens its menu from the hidden measuring lane, and again each time More opens
- where: packages/ui/src/components/Bar/BarOverflow.tsx:41 (BarLane)
- scenario: `<Bar overflow="menu">` too narrow for its last cell, a `BarMenu defaultOpen`. The first layout measurement folds it before passive effects run, so it is remounted in the lane, a hidden, inert box. Its `retry` effect then calls `trigger.show`, which portals a visible menu placed at the invisible button's rect. Opening More unmounts the lane copy and mounts another in the popover, whose fresh `pending` ref opens the menu once more; closing More mounts a lane copy that opens it again. It should open once, and never from a cell nobody can see.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarOverflow.tsx, packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: lane copies run live effects, and folding remounts the cell
- confidence: likely

## A custom renderer's bar cell sets its label against its control with no gap, and does not stack or turn in a vertical bar
- where: packages/ui/src/components/Bar/renderBarLeaf.tsx:61 (withBarLabel)
- scenario: a `PrefsBar` with `renderers={{ size: ctx => <MyNumber …/> }}` for a `number` leaf. `withBarLabel` returns the label and the control as a bare fragment, which lands in `.cell`, a flex row with no `gap`, so "Size" touches the control. The built-in cell wraps both in `.field`, which has the gap, stacks them down a vertical bar, and dims the label when the control is disabled. None of these apply to the custom one, and in a vertical bar the pair sits side by side past the bar's width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/renderBarLeaf.tsx, packages/ui/src/components/Bar/BarField.tsx
- size: function
- cause: missing `.field` wrapper
- confidence: sure

## `framed="segmented"` neither scrolls nor contains cells it has no room for
- where: packages/ui/src/components/Bar/BarLine.tsx:75 (BarLine)
- scenario: `<Bar framed="segmented">` with 400px of buttons in a 260px host and the default `overflow="scroll"`. `:where(.segmented)` caps the strip at `max-inline-size: 100%`, but `f.scrollStrip` is added only for `true` and `'band'`, so the buttons run on past the strip's border and background, over what follows. `overflow` documents `'scroll'` as keeping every cell on the line, "which a framed bar scrolls".
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/barFrames.module.css
- size: line
- cause: segmented frame left out of the scrolling strips
- confidence: likely

## A straight bar under a rotated ancestor measures its cells wrongly and folds cells that fit
- where: packages/ui/src/components/Bar/useBarOverflow.ts:79 (readLine)
- scenario: a horizontal `overflow="menu"` bar 300 by 30px inside an element with `transform: rotate(90deg)`. `getBoundingClientRect().width` is then the bar's height, so `scale` = 30 / 300 = 0.1, and a 60 by 28px cell reads as 28 / 0.1 = 280px. Nearly every cell folds into More though all fit, and `--bar-natural` comes out thousands of px. Other angles skew it too: at 45° a 28px square reads about 51px. The room (`contentLength`) is untransformed, and curved bars avoid this by reading `layoutWidth`.
- evidence: read
- severity: low
- size: function
- cause: lengths read from the transformed bounding box
- confidence: sure

## `useMenuLeast` reports a wrong shortest length for a menu bar in a rotated dock
- where: packages/ui/src/components/Bar/useMenuLeast.ts:17 (measure)
- scenario: a `BarMenu` 90 by 28px drawn as a dock's bar under `rotate(90deg)`. The span and `own.width` are both read from the rotated box, so the span is the 28px height and the scale 28 / 90; with a grip ahead of the button, the grip's share, which now lies along the screen's y, is lost entirely. The dock is told the bar can be about the button's length alone and squeezes it shorter than its grip and button.
- evidence: read
- severity: low
- size: function
- cause: lengths read from the transformed bounding box
- confidence: likely

## A Cmd-drag on a straight bar under a quarter-turned ancestor cannot pick a gap
- where: packages/ui/src/components/Bar/BarLine.tsx:48 (BarLine, `measure`)
- scenario: a horizontal reorderable bar inside `rotate(90deg)`. Its cells run down the screen, so every cell's middle has the same `clientX`, and `measure` reads only `clientX`. Dragging along the bar moves nothing, and a pixel of sideways drift sends the unit to the first or last place. A curved bar maps the pointer back through its band for this.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/barLines.ts
- size: function
- cause: screen axis used as the bar's axis
- confidence: sure

## A divided status strip with `overflow="menu"` stays folded at a width where it fits unfolded
- where: packages/ui/src/components/Bar/barFrames.module.css:74 (.footer:has(> [role='separator']))
- scenario: `<Bar framed="status" divided overflow="menu">` with two readouts. With both on the line there is a direct-child separator and the gap is `space-8 / 2`; once the second folds, its divider moves to the lane, `:has` stops matching, and the gap doubles. The fold is then judged with the full gap for both spaces, so growing the strip back to a width at which it was unfolded on the way down leaves it folded: `space-8` px more is needed. `--bar-natural` also comes out that much longer while folded. The same width gives two answers depending on history.
- evidence: read
- severity: low
- size: line
- cause: the measured gap depends on whether the fold left a divider on the line
- confidence: sure

## A curved bar on a closed run lets its last item overlap its first at the seam
- where: packages/ui/src/components/Bar/BarAlong.tsx:62 (BarAlong, `room`)
- scenario: a `Bar overflow="menu"` along a full ring whose items and gaps total up to `run.length + 8`. The room is `run.length + RUN_SLACK`, slack meant for an open run whose ends may overhang, and it counts no gap for the seam. On a ring the end meets the start, so everything is judged to fit and the last item, or the More button, overlaps the first by up to 8px instead of folding. The spacer computation just below does subtract the seam gap for `run.closed`.
- evidence: read
- severity: low
- size: line
- cause: open-run slack applied to a closed run, seam gap not counted
- confidence: likely

## Shift+Alt+arrow announces the group's first control rather than the group it moved
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:166 (onKeyDownCapture)
- scenario: a `PrefsBar` with a section "Marks" holding "Ligatures" and "Kerning". With focus on Kerning, Shift+Alt+Right moves the whole section, but the name comes from `nameOf(units[from].els[0])`, the first cell's first control, so the live region says "Ligatures, 3 of 4". A listener hears that a control they were not on moved alone.
- evidence: read
- severity: low
- size: function
- cause: a group unit has no name of its own, so its first element's is used
- confidence: likely

## An empty string child takes a cell on the line
- where: packages/ui/src/components/Bar/barItems.tsx:68 (flatChildren)
- scenario: `<Bar divided>{title && <b>{title}</b>}<Button/></Bar>` with `title = ''`. React draws nothing for `''`, but `flatChildren` skips only null and booleans, so the bar draws an empty cell, with the bar's gap and here a divider after it: the strip opens with a stray rule.
- evidence: read
- severity: low
- size: line
- cause: `''` not treated as an empty slot
- confidence: sure

## A straight bar nested in a curved bar's item marks a drop on the wrong side
- where: packages/ui/src/components/Bar/Bar.module.css:353 (.cell[data-bar-drop='before'])
- scenario: a reorderable `Bar` as a cell of a `Bar` along a curve, where that item took the half turn (`--at-upright: 180deg`) or the run reads right to left (`--bar-run: -1`). Both properties inherit into the nested straight bar, so its own cells' `calc(-2px * cos(…) * var(--bar-run))` flips sign, and the "before" bar is drawn after the cell. The rule's comment says what sits inside an item is laid out in its own inline direction, and `.unit` is treated so; a nested bar's `.cell` is not.
- evidence: read
- severity: low
- size: line
- cause: inherited custom properties read by a nested bar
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

<!-- done: 18 findings, files read: 39 -->
