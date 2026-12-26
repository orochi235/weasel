# Findings: ui.components.Bar

## Reordering a folded `overflow="menu"` bar writes an order missing the folded units, so the moved unit lands in the More menu
- where: packages/ui/src/components/Bar/useBarReorder.ts:211 (movedInto)
- scenario: `<Bar overflow="menu" order={order} onReorder={setOrder}>` with keyed children `a b c d` and no `keysOf`. While wide, the reader moves `d` first, so the host stores `['d','a','b','c']`. The bar narrows to `d a | More(b c)`. Alt+Right on `d` (or a Cmd-drag past `a`) reports `['a','d']`, because `keys` falls back to the units marked on the line and folded units carry no marks. `orderUnits` then slots the unlisted `b` and `c` in by schema index (`resolveOrder(…, 'schema')`), giving `a b c d`. The bar now shows `a b` and `d` has jumped to the end of the menu; expected `a d | b c`. The bar holds every child itself, folded ones included, so it can give the whole list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.tsx, packages/ui/src/components/Bar/barItems.tsx, packages/ui/src/components/Bar/useBarReorder.ts, packages/ui/src/components/Bar/useBarReorderKeys.ts
- size: function
- cause: folded units left out of the fallback key list
- confidence: sure

## A straight `overflow="menu"` bar under a rotated ancestor measures its items wrong and folds them although they fit
- where: packages/ui/src/components/Bar/useBarOverflow.ts:75 (readLine)
- scenario: a 400x30 horizontal bar inside `transform: rotate(90deg)` with 50x24 items. `getBoundingClientRect` returns the rotated box, so `scale = 30/400 = 0.075` and each item reads `24/0.075 = 320` px, not 50. The bar folds nearly everything into More and asks for a huge `--bar-natural`. At any other angle the item and bar aspect ratios differ, so lengths are wrong too. A curved bar reads untransformed layout widths (`useItemLengths`/`layoutWidth`) and is tested rotated; the straight one only undoes a uniform scale.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarOverflow.ts (measure with `layoutLength`)
- size: function
- cause: axis-aligned client rects used as layout lengths
- confidence: sure

## Cmd-drag reorder on a straight bar reads raw screen x or y, so it breaks under a rotated or mirrored ancestor
- where: packages/ui/src/components/Bar/BarLine.tsx:51 (BarLine, `measure`)
- scenario: a horizontal bar inside `rotate(90deg)`: every unit's middle has the same `clientX`, so `gapByMidpoint` answers either 0 or all of them, and dragging down the visible row can only drop at one end, decided by sideways wobble. A wrapped bar inside `scaleX(-1)` fails as well: `wrappedPosition` negates x only for CSS `rtl`, so positions fall within a line while rising across lines, and drops land in the wrong gap. The curved bar maps the pointer back through its band and works in both.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/barLines.ts
- size: function
- cause: pointer not mapped into the bar's own frame
- confidence: sure

## `useMenuLeast` reports a wrong least length to the dock under a rotated ancestor
- where: packages/ui/src/components/Bar/useMenuLeast.ts:22 (measure)
- scenario: a `BarMenu` in a movable `ToolbarDock` inside `rotate(90deg)`, with a 14px grip beside an 80x24 button. `own.width` reads 24 and the layout width 80, so `scale` is 0.3. The horizontal extent of the lead and button is their rotated height, 24, so `least` is 80 and the lead ahead of the button is dropped. A squeezed row then gives the bar less than its lead and button need.
- evidence: read
- severity: low
- size: function
- cause: axis-aligned client rects used as layout lengths
- confidence: likely

## An open `BarMenu` keeps calling the `onChange` it was opened with after the host passes another
- where: packages/ui/src/components/Bar/BarMenu.tsx:85 (BarMenu, redraw effects)
- scenario: the menu is open, `schema` and `values` keep their identity (for example a stable store getter), and the host rerenders with a new `onChange`, such as one closing over a newly selected target. The rows close over the `write` of the render that resolved them, and the redraw effects depend only on `schema`, `over`, `writes`, `values`, and the registry. Clicking a row calls the old `onChange` and edits the old target. `useHeldCallbacks` does not help: it makes a new gated function per raw callback, and the old one still calls the old raw one. An `onChange` that is added or removed while the menu is open is missed the same way.
- evidence: read
- severity: medium
- size: line
- cause: stale callback captured in resolved menu entries
- confidence: sure

## A `defaultOpen` `BarMenu` emptied by a change of `values` or of the registered actions never opens again
- where: packages/ui/src/components/Bar/BarMenu.tsx:86 (BarMenu, `useRedrawOnChange` callback)
- scenario: `defaultOpen`, with one row that has `showIf: { path: 'visible' }`. The menu opens, `visible` turns false and the menu closes, then `visible` turns true and it stays shut. Only the `[schema, over]` effect sets `pending` again when the rows run out; the `useRedrawOnChange` path calls `trigger.redraw(resolve())` directly, which closes the menu without doing so. The component's own comment and the 2026-12-23 call in `docs/unruled.md` say a menu the reader did not close opens again at its next row, and that holds for a schema edit alone.
- evidence: read
- severity: low
- size: line
- cause: two redraw paths, one skips re-arming `pending`
- confidence: sure

## A `defaultOpen` `BarMenu` folded off the line opens from its invisible copy, and pops open again on each fold
- where: packages/ui/src/components/Bar/BarOverflow.tsx:42 (BarLane)
- scenario: `<Bar overflow="menu">` holds a `<BarMenu defaultOpen>` the line has no room for. The lane mounts a live copy of the cell only to measure it, and that copy's mount effect opens its menu in a portal, placed at a hidden, inert button. The same follows a resize: the reader closes the menu, the window narrows, the cell moves from line to lane and so remounts, and the menu opens with nobody asking. `defaultOpen` promises to open "once on mount".
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarOverflow.tsx, packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: measuring copy runs the cell's mount effects
- confidence: likely

## A compound leaf disabled in a bar drops its `disabledReason`
- where: packages/ui/src/components/Bar/renderBarLeaf.tsx:51 (renderBarLeaf)
- scenario: an object leaf (margins) with `enableIf` failing and `disabledReason: 'Turn margins on first'`, drawn in a `PrefsBar`. Its `BarPopover` gets `disabled` alone, so the button is natively disabled, cannot be focused or hovered, and never says why. `PrefBase.disabledReason` is documented as "read in its tooltip while it is", a one-control leaf in the same bar carries it through its field, an `action` leaf through `useLeafAction`, and `BarPopover` takes a `disabledReason`.
- evidence: read
- severity: medium
- size: line
- cause: option dropped on one path
- confidence: sure

## An `icon` of `false` or `''` hides the name with no glyph in its place
- where: packages/ui/src/components/Bar/popFace.tsx:19 (popAttrs)
- scenario: `icon` is typed `ReactNode`, so `<BarPopover label="Margins" icon={hasIcon && <Icon …/>}>` with `hasIcon` false is valid. `popAttrs` tests `icon == null`, sets `data-icon`, and down a vertical bar the CSS hides `.popLabel`, leaving a button that shows only a caret. `BarLabel` in BarField.tsx:146 makes the same mistake with `icon ?? <FitLabel …>`: a number field with `icon={false}` shows no name at all, in either orientation.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/popFace.tsx, packages/ui/src/components/Bar/BarField.tsx
- size: line
- cause: nullish test on a ReactNode that may render nothing
- confidence: sure

## An empty-string child makes an empty cell on the bar
- where: packages/ui/src/components/Bar/barItems.tsx:75 (flatChildren)
- scenario: `<Bar divided>{name && <Button>{name}</Button>}<Button>Save</Button></Bar>` with `name === ''`. React draws nothing for `''`, but `flatChildren` drops only null, undefined, and booleans, so the bar draws an empty cell with a gap and a divider after it. Between two `Bar.Divider`s it also defeats the rule that a divider is never drawn twice in a row.
- evidence: read
- severity: low
- size: line
- cause: `''` not treated as an empty child
- confidence: sure

## A vertical bar with `wrap` stays one column wide, so its second column spills out or is clipped
- where: packages/ui/src/components/Bar/Bar.module.css:32 (`.bar[data-orientation='vertical']`)
- scenario: `<Bar orientation="vertical" wrap framed="band">` in a host shorter than its cells. `.wrap` sends cells to a second column, but `max-inline-size: var(--bar-side-max)` holds the bar at one control's width. With `band` the strip is `overflow-x: hidden`, so the second column is cut off and cannot be reached; unframed, it draws over whatever is beside the bar. `wrap` is documented as "Lets the cells run onto a second line rather than overflow", and `wrappedPosition` handles wrapped columns, so the case is meant to work.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.module.css, packages/ui/src/components/Bar/barFrames.module.css
- size: function
- cause: one-column width cap kept while wrapping
- confidence: likely

## A keyed child `keysOf` does not list is marked draggable and shows a drop mark, but never moves
- where: packages/ui/src/components/Bar/barItems.tsx:119 (lineItems)
- scenario: `<PrefsBar schema={…} onReorder={…}><Button key="help">Help</Button></PrefsBar>`. The bar's `keysOf('')` lists the schema's children only, yet `lineItems` marks `help` as a unit of `''`. Cmd-dragging it dims it and shows where it would land, its button names Alt+arrow shortcuts, and `movedInto` then finds no index and returns the order unchanged. Dragging a schema cell beside `help` shows a drop mark and does nothing on release, and so does Alt+Right on the last schema cell. `orderUnits` already treats such a key as fixed, so marking and ordering disagree on what can move.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/barItems.tsx, packages/ui/src/components/Bar/useBarReorder.ts
- size: function
- cause: units marked without consulting `keysOf`
- confidence: sure

## A keyboard move that folds the unit into the More menu is never announced
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:101 (useBarReorderKeys, announcement effect)
- scenario: `[a, g.p, g.q | More(g.r)]` in an `overflow="menu"` bar. Alt+Right on `a` moves it past the group, which folds it. `containerUnits` lists only units drawn on the line, so `findIndex` answers -1 and `setAnnouncement` is skipped. Focus jumps to More and a screen reader hears nothing of the move, or finds an older move's words still in the live region. The hook says "Each move calls `onReorder` once and sets `announcement`". A move that stays on the line has a wrong total too: "2 of 3" when the container holds more in the menu.
- evidence: read
- severity: low
- size: function
- cause: position read from the drawn line, not the container's list
- confidence: sure

## Refocus after a keyboard move picks the wrong control when the unit holds a disabled one
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:114 (useBarReorderKeys, refocus)
- scenario: a `Bar.Group` of `[Undo (disabled), Redo, Cut]` with focus on Redo. The keydown stores `index = 1` from the unfiltered `controlsOf(grabbed)`. If the move remounts the unit and focus is lost, the refocus filters disabled controls out first and takes `[Redo, Cut][1]`, so focus lands on Cut. The hook promises "Focus stays on the control that had it".
- evidence: read
- severity: low
- size: line
- cause: index taken from an unfiltered list and used in a filtered one
- confidence: likely

## Files read
packages/ui/src/components/Bar/Bar.module.css
packages/ui/src/components/Bar/Bar.overflow.stories.module.css
packages/ui/src/components/Bar/Bar.overflow.stories.tsx
packages/ui/src/components/Bar/Bar.stories.module.css
packages/ui/src/components/Bar/Bar.stories.tsx
packages/ui/src/components/Bar/Bar.tsx
packages/ui/src/components/Bar/BarAlong.module.css
packages/ui/src/components/Bar/BarAlong.tsx
packages/ui/src/components/Bar/BarField.fixtures.tsx
packages/ui/src/components/Bar/BarField.stories.tsx
packages/ui/src/components/Bar/BarField.tsx
packages/ui/src/components/Bar/BarLine.tsx
packages/ui/src/components/Bar/BarMenu.stories.tsx
packages/ui/src/components/Bar/BarMenu.tsx
packages/ui/src/components/Bar/BarOverflow.tsx
packages/ui/src/components/Bar/BarPopover.stories.tsx
packages/ui/src/components/Bar/BarPopover.tsx
packages/ui/src/components/Bar/barFrames.module.css
packages/ui/src/components/Bar/barItems.tsx
packages/ui/src/components/Bar/barLabel.module.css
packages/ui/src/components/Bar/barLeadHandle.tsx
packages/ui/src/components/Bar/barLines.ts
packages/ui/src/components/Bar/barMarks.ts
packages/ui/src/components/Bar/barMenuRoot.ts
packages/ui/src/components/Bar/barOrder.ts
packages/ui/src/components/Bar/barParts.module.css
packages/ui/src/components/Bar/barParts.tsx
packages/ui/src/components/Bar/barSide.ts
packages/ui/src/components/Bar/barTurn.module.css
packages/ui/src/components/Bar/index.ts
packages/ui/src/components/Bar/popFace.tsx
packages/ui/src/components/Bar/renderBarLeaf.tsx
packages/ui/src/components/Bar/useBarFold.ts
packages/ui/src/components/Bar/useBarOverflow.ts
packages/ui/src/components/Bar/useBarReorder.ts
packages/ui/src/components/Bar/useBarReorderKeys.ts
packages/ui/src/components/Bar/useMenuLeast.ts
packages/ui/src/components/Bar/useRedrawOnChange.ts
packages/ui/src/components/Bar/useTurnToFit.ts

<!-- done: 14 findings, files read: 39 -->
