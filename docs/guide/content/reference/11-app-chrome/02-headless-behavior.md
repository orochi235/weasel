---
packages: [ui-input, ui-logic]
---

# 11.2 Headless behavior

Two packages hold what a control does apart from how it is drawn, so a DOM component and a widget drawn on a
canvas run the same rule and each draws the result its own way. `@weasel-js/ui-input` is what a key or a pointer
does to a control, as pure functions over numbers, keys, and boxes. `@weasel-js/ui-logic` is what the two
targets share past input: the measure and draw contract, keyboard focus as one interface, the disabled and
read-only hold rule, control size, and cuts between a list's rows.

Neither package needs React or a DOM. Neither imports React, reads `document` or `window`, or depends on
`@weasel-js/core`, and nothing either depends on needs React. Each has one entry point and no peers.

| Import | Depends on | Tier | Carries |
|---|---|---|---|
| `@weasel-js/ui-input` | `geom`, `gestures`, `quantity`, `registry` | `base` (core depends on it) | Lists, trees, typeahead, tab order, directional focus, steps, sliders, windowed tracks, grids, reorder, edge scroll, wheel, presses, hold-to-repeat, selection models, parameter sweeps, and how a text edit ends. |
| `@weasel-js/ui-logic` | `geom` | `other` | `HeadlessComponent` and `MeasureEnv`, the measured button, row list, and menu panel, `FocusScope`, holds, `ControlSize`, and cuts. |

The DOM side is `@weasel-js/ui`, [§11.1](01-the-ui-kit.md): its `ItemList`, `Tree`, `Slider`, `SegmentedBar`,
number fields, and roving tab index run on these functions. The canvas side is `@weasel-js/hud`,
[§11.6](06-widgets-on-the-canvas.md), and the menu model is
[§11.5](05-menus.md). Which ids a press selects, with anchors and ranges, is
[§2.8](../02-foundations/08-selection-as-a-value.md); the React hooks the kit shares are
[§2.7](../02-foundations/07-shared-react-pieces.md); keymaps and shortcut text are [§5.11](../05-input/11-keymaps.md).

These are not gestures or actions in the dispatcher's sense. A gesture is how input arrives and an action is what
to do about it; a function here is what a control's own handler, or an action bound to a gesture, calls to decide
what the key or the pointer means for that control.

## Conventions

- **Keys are `KeyboardEvent.key` strings**: `'ArrowDown'`, `'Home'`, `' '` for Space.
- **An index is a highlight or a focus**, and `null` is none. In a list, an index that names no item (past the end
  of a list that shrank, or not a whole number) reads as no highlight.
- **A function returns what the key asks for and changes nothing.** The caller moves the highlight, writes the
  value, or ignores it. The exceptions are the selection models, which report through the spec's `onChange`, and
  `createStepRepeat`, which calls `step`.
- **`dir: 'rtl'` mirrors Left and Right** wherever a function takes it. Up and Down never swap.

## Lists and trees

A `ListShape<T>` says how a list is read.

| `ListShape` field | Default | Meaning |
|---|---|---|
| `canStop(item)` | Every item | Whether the highlight can land on it. A separator or a heading can't. |
| `orientation` | `'vertical'` | Which arrows move it: `'vertical'`, `'horizontal'`, or `'both'`, as a radio group answers all four. |
| `dir` | `'ltr'` | Under `'rtl'` Left steps forward and Right back. |
| `wrap` | `true` | An arrow past either end comes round to the other. |

| Function | Returns |
|---|---|
| `firstStop(items, shape?)` | The first index the highlight can land on, or null. |
| `stepStop(items, at, dir, shape?)` | The next stop from `at` in direction `dir` (`1` or `-1`). From null, or an index naming no item, the first or the last. Without wrap an end stays where it is. Null when there is no stop. |
| `arrowDir(key, shape)` | `1`, `-1`, or `0` for a key that is not one of the list's arrows. |
| `rovingKey(items, at, key, shape?)` | A `RovingResult`: `{ handled: false }`, or `{ handled: true, at }` for an arrow, Home (first stop), or End (last stop). |

`treeKey(items, at, key, shape)` is a tree's Right and Left, the WAI-ARIA way, over the rows shown in drawn order.
It returns a `TreeKeyResult`: `{ handled: false }`, `{ handled: true, toggle }` to open or close row `toggle`, or
`{ handled: true, at }` to move, where `at` null takes the key without moving.

| `TreeShape` field | Meaning |
|---|---|
| `isBranch(item)`, `isOpen(item)` | Whether it can open, and whether it is open. |
| `isChildOf(child, parent)` | Whether `child` is one of `parent`'s own children. |
| `canToggle(item)` | Whether a branch can open or close now. Default every branch. |
| `dir` | Under `'rtl'` Left opens and Right closes. Default `'ltr'`. |

- **Right** on a closed branch opens it (or takes the key without moving when it cannot toggle); on an open branch
  it steps to the first child, or takes the key when the next row is not one; on a leaf it is not handled.
- **Left** closes an open branch that can toggle, else steps to the parent; with no parent it is not handled.

`rowKey(items, at, press, shape?, searching = false, apple = false)` is every key a list of rows answers. It reads
a `KeyPress` (`key`, `code`, and the four modifier flags) against a `RowKeysShape<T>`, a `ListShape` plus `tree`
(a `TreeShape`), `selectAll`, `activate`, and `typeahead`, each off unless set. It returns a `RowKeyAction` for the
caller to carry out, or null for a key that is not the list's. Keys are tried in this order:

| Key | `RowKeyAction` |
|---|---|
| Mod+A, with `selectAll`, Alt and Shift up | `{ kind: 'selectAll' }` |
| The list's arrows, Home, End | `{ kind: 'move', at, extend }`, `extend` when Shift is held |
| Right and Left, with `tree` | `{ kind: 'toggle', at }` or `{ kind: 'move', at, extend: false }` |
| Space while `searching`, with `typeahead` | `{ kind: 'type', held: true }` |
| Enter or Space, with `activate` | `{ kind: 'activate' }` |
| One character, no Ctrl, Cmd, or Alt, with `typeahead` | `{ kind: 'type', held: false }` |

- **Mod is Command when `apple`**, held without Ctrl, and Ctrl held without Command otherwise. The letter is read
  through `chordKey` from `@weasel-js/gestures`, so Mod+A works on a non-Latin layout.
- **A tree takes the list's `dir`** when its own `TreeShape` sets none.
- **`held` says the key is the list's** whether or not the search finds a row, so a space mid-search never
  activates.

## Typeahead

| Export | Signature or value |
|---|---|
| `TYPEAHEAD_RESET_MS` | `500`: how long typing can pause before the buffer starts over. |
| `TypeaheadBuffer` | `{ text, at }`: what was typed, and when the last key came. |
| `EMPTY_TYPEAHEAD` | `{ text: '', at: -Infinity }`. |
| `TypeaheadShape<T>` | `canStop` from `ListShape`, plus `label(item)`, the text an item is found by. |
| `typeaheadSearching(buffer, now, resetMs?)` | Whether a search is under way: text typed less than `resetMs` ago. A `now` before the last key is no search. |
| `typeaheadMatch(items, at, query, shape)` | The first stop whose label starts with `query`, searching forward with wrap, or null. |
| `typeaheadStep(items, from, buffer, key, now, shape, resetMs?)` | `{ buffer, hit }`: the new buffer and the index it lands on. |

- **Matching is a prefix match on folded text** (`foldText` from `@weasel-js/registry`: case-folded and composed).
- **A one-character query starts after the highlight**, so repeating a letter cycles; a longer one starts at it,
  so typing on keeps the match. With no highlight the search starts at the first item.
- **A key that repeats the whole buffer** (`s`, `s`, `s`) searches that one letter again rather than `sss`.

## Tab order and directional focus

| Function | Returns |
|---|---|
| `tabSort(targets, declared)` | A new array: targets whose `declared(t)` gives a place first, ascending, then the rest in the given order. In the DOM a positive `tabindex` declares a place and `0` does not. |
| `tabBefore(declared, isBefore)` | A comparator `(a, b)`: the earlier declared place, then `isBefore` (document order, say) between equal places. |
| `tabStep(order, from, direction, isBefore?)` | The target one Tab step from `from` through `order`, or null past either end. From null, `'next'` is the first and `'prev'` the last. |

A `from` no longer in `order` (hidden since it took focus) steps from where it sits, which `isBefore` says; without
`isBefore` it steps as null does.

Targets placed freely take the arrows by where they sit. Boxes are `Rect`s in the surface's own x and y, with y
growing downward, and distances are measured center to center.

| Export | Signature or value |
|---|---|
| `Heading` | `'left'`, `'right'`, `'up'`, or `'down'`. |
| `headingOf(key)` | The heading an arrow key asks for, or null. |
| `HEADING_DRIFT` | `2`: what a unit of drift across the heading costs against a unit of travel along it. |
| `headingCost(from, to, heading, drift?)` | Travel along the heading plus `drift` times the distance across it. Null for a target not strictly ahead. |
| `nearestToward(from, targets, heading, drift?)` | The index of the cheapest target, the earlier of two that tie, or -1 when none is ahead. A null or undefined box is passed over. |

## Arrow steps and sliders

| Export | Signature or value |
|---|---|
| `COARSE_STEPS` | `10`, re-exported from `@weasel-js/quantity`. |
| `arrowSteps(key, shift, dir = 'ltr')` | Steps along one axis: `1`, or `COARSE_STEPS` with Shift, positive toward Right and Up. Null for any other key. The caller multiplies by its step. |
| `rangeKey(key, shift, dir = 'ltr')` | `arrowSteps`, PageUp and PageDown as `COARSE_STEPS` and its negative, and Home and End as `'home'` and `'end'`. Null for any other key. |

The same keys on a plane, as a `{ dx, dy }` move, are `arrowMove` in `@weasel-js/quantity`.

A slider's pointer half reads a `TrackMap`, the two-way map between a value and its place along the track as a
fraction (`toFraction(v)`, `toValue(f)`, 0 at one end and 1 at the other), so the rule does not care what the track
is.

| Function | Returns |
|---|---|
| `sliderAt(f, shape)` | The value a pointer at track fraction `f` picks. |
| `attract(v, stops, tolerance, toFraction?)` | The stop nearest `v` within `tolerance`, else `v`. With `toFraction` the distance and `tolerance` are track fractions; without it, `v`'s own units. |
| `evenMap(stops)` | A `TrackMap` giving every gap between stops the same length. Needs two stops or more, ascending; clamps to the outer stops. |
| `usableStops(stops, min, max)` | The stops inside `min` to `max`, deduplicated and ascending, as `SliderStop<L>` (`{ value, label? }`). A duplicate keeps the first label given. |
| `clampOrdered(v, thumbs, index, min, max, step)` | `v` held strictly between thumb `index`'s neighbors, a step apart (a thousandth of the span without one) and inside `min` to `max`. Neighbors too close for that hold it between them. |
| `sliderKey(key, shift, shape)` | The value one key moves a thumb to, or null for a key a slider does not answer. |

| `SliderAtShape` field | Default | Meaning |
|---|---|---|
| `toFraction`, `toValue` | | The `TrackMap`. |
| `min`, `max` | | The least and greatest value a pointer can pick. Either may be infinite. |
| `step` | | The step grid. |
| `origin` | `min`, else `max` where `min` is infinite, else 0 | Where the step grid starts. |
| `stops` | `[]` | Values the pointer is pulled onto. |
| `pull` | `0` | How near a stop pulls, as a track fraction. At 0 only a pointer exactly on a stop lands on it. |
| `strict` | | Only a stop can be picked: the nearest, however far. |
| `free` | | Pass the stops by. Not read under `strict`. |

`sliderAt` first pulls from the pointer's own value, since rounding to the step can carry it away from the stop it
is on; failing that it rounds to the step grid, pulls again, and clamps. A pull is taken before the clamp, so a
pointer past an end reaches no stop it is not within reach of. Under `strict`, with stops, the nearest stop is
returned unclamped.

| `SliderKeyShape` field | Meaning |
|---|---|
| `thumbs`, `index` | Every thumb's `{ value }`, and the one the key went to. |
| `min`, `max` | The ends of the track. |
| `step` | The step; without one, a hundredth of the range. |
| `stops` | Usable stops, ascending. With any, a key moves by whole stops rather than by value. |
| `ordered` | Keep the thumb between its neighbors. |
| `range` | The finite range, where the track runs past it to an endless end's stop. Default the track. |
| `dir` | Under `'rtl'` the horizontal arrows are mirrored. |
| `bounds()` | This thumb's own limits inside the track, read only for a key the slider answers. |
| `keyStep(steps)` | Where the thumb lands `steps` presses away, for a track whose values are not what the user counts in. Wins over `stops` and `step`. |

- **Home and End go to the thumb's ends**: `min` to `max` narrowed by `bounds()`.
- **Stepping by stops saturates** at the last stop that way, and a value past the outermost stop does not step
  back toward it.
- **An endless end's stop is one press past the range's end.** A move that would overshoot the end lands on the
  end first, and a press back from the end stop lands on the range's end.
- **With `ordered` and `stops`**, a thumb its neighbors push off a stop lands on the nearest stop it may hold.

## Windowed tracks

A `Span` (`{ from, to }`) is a stretch of values: a track's whole range, or the window of it a track shows. Every
function returns a new span and changes none.

| Function | Returns |
|---|---|
| `spanFraction(span, v)` | Where `v` sits as a fraction: 0 at `from`, 1 at `to`, outside that past either end. 0 for an empty span. |
| `spanValue(span, f)` | The value at fraction `f`. |
| `spanShare(span, length)` | A length as a fraction of the span's. 0 for an empty span. |
| `spanMap(span)` | The span laid linearly along a track, as a `TrackMap`. Unclamped: a place off either end maps to a value outside the span. |
| `spanClamp(span, bounds)` | The span moved inside `bounds`, keeping its length, or shortened to `bounds` where it is longer. |
| `spanPan(span, by, bounds)` | The span shifted by `by` inside `bounds`. |
| `spanZoom(span, at, factor, bounds, minLength = 0)` | The span scaled by `factor` about `at`, which keeps its place unless `bounds` push it. Below 1 narrows. No shorter than `minLength`, no longer than `bounds`. |

```ts
const window = { from: 2000, to: 3000 };
const track = { min: 0, max: Infinity, ...spanMap(window) };
sliderAt(0.5, track);                                        // 2500
spanZoom(window, 2500, 0.5, { from: 0, to: 10_000 });        // { from: 2250, to: 2750 }
```

## Grids

A `Tiling` lays a run of same-size items `columns` across in reading order. `columns` is held to a whole number
from 1 to 2^24 (`wholeColumns(columns)`); `lastRow`, a `LastRow` (`'start'`, `'center'`, `'end'`, or `'fill'`,
default `'start'`), says where a short last row sits.

| Function | Returns |
|---|---|
| `tileGrid(count, spec)` | A `TileGrid`: where the items sit on the grid's tracks. |
| `tileRows(count, across)` | The rows as item indices in reading order. |
| `rowOffset(length, columns, align = 'start')` | How many columns in a row of `length` items starts. A `'fill'` row starts at 0. |
| `gridLayout(rows, across, lastRow = 'start')` | A `GridLayout`: each row's `offsets` and item `widths` in columns, and an optional `dir`. |
| `rovingGridTarget(current, key, enabled, rows, layout?)` | Where `key` takes focus from item `current`, or null when it does not move it. |
| `tileKey(current, key, count, spec, opts?)` | `rovingGridTarget` over `count` items tiled by `spec`; `opts` is `{ dir, enabled }`, every item enabled by default. |

| `TileGrid` field | Meaning |
|---|---|
| `tracks` | Tracks across: twice `columns`, so a short row can sit a half column in, or enough for both a full row and a stretched one to divide evenly. |
| `span`, `fillSpan` | Tracks a full row's item spans, and a stretched last row's. |
| `lead` | Tracks an offset last row sits from the start; 0 at the start, stretched, or with no short row. |
| `lastStart` | The index of the last row's first item. |
| `stretched(i)` | Whether item `i` is in a stretched last row. |
| `corners(i)` | The grid's outer corners item `i` sits on, in the inline direction: `ss` top-left, `se` top-right, `es` bottom-left, `ee` bottom-right. |

In `rovingGridTarget`, Left and Right step through the enabled items in reading order, wrapping (mirrored under
`'rtl'`), and Home and End go to the first and last. Up and Down move to the item drawn under this one in the next
row, by each row's offset and widths: the item covering most of this one's columns, the later of two equal ones
going down and the earlier going up, so Down then Up comes back. Under none, the row's nearest end. They pass over
a row where that item is disabled or the cell holds `-1` (a slot with no item), and stop at the first and last rows.

## Reorder and drop gaps

A destination is a gap counted before anything is taken out: 0 before the first item, `length` after the last, and
`i` between items `i - 1` and `i`. The items moved are named by their indices, so a selection moves in one go. An
index that is not a whole number, or lies outside the list, names nothing; a gap past either end is that end.

| Function | Returns |
|---|---|
| `moveItems(items, at, to)` | A new array: the items at `at` taken out and put back, in their order, in gap `to`. |
| `movedIndex(at, to, length)` | The index the first moved item holds afterward. |
| `isNoopDrop(at, to, length)` | Whether the items stay where they are: a contiguous run dropped at either of its ends or inside it. False for no items. |
| `nudgeGap(at, by, length)` | The gap a one-place move (`by` -1 or 1) sends the items to, or null off either end or for no items. |
| `gapByMidpoint(mids, p)` | The gap point `p` falls in, each item split at its middle: how many of `mids` it has reached. Middles running backward (a right-to-left row along x) count the other way. |
| `nearestGap(gaps, p)` | The index into `gaps` of the one nearest `p`, the earlier of two that tie, or -1 for none. For gaps drawn at places of their own. |
| `dropBand(f, band = 0.5)` | `'before'`, `'into'`, or `'after'`, for a pointer at fraction `f` along one item. The default leaves no middle. |
| `dropSide(dropIndex, i, count)` | Which edge of row `i` draws the seam for a drop in gap `dropIndex`: `'before'` for its own gap, `'after'` on the last row for the end gap, else undefined. |
| `isNudgeChord(e)` | Alt with neither Ctrl nor Cmd: the chord that moves an item instead of focus. |
| `nudgeOf(e, back = 'ArrowUp', on = 'ArrowDown')` | `-1`, `1`, or null for a keystroke read as a `NudgeKey` (`key`, `altKey`, `ctrlKey`, `metaKey`). |

`movedIndex` and `isNoopDrop` throw a `RangeError` when `length` is not a whole number, 0 or more.

## Edge scroll and wheel

| Export | Signature or value |
|---|---|
| `EDGE_SCROLL_MARGIN` | `48` px. |
| `edgePush(span, p, margin?)` | How hard a pointer at `p` pushes `span` to scroll, from -1 (toward `from`) to 1 (toward `to`). |
| `edgeScroll(bounds, point, margin?)` | `{ x, y }`: `edgePush` on both axes of a `Rect`. Multiply by a top speed. |
| `EDGE_SCROLL_SPEED` | `1200` px per second at full push. |
| `createEdgeAutoScroll(opts)` | An `EdgeAutoScroll`: `frame(time)` scrolls for one frame and answers whether to run another; `rebase()` forgets the last frame's time. |
| `EdgeAutoScrollOptions` | `boxes()`, innermost first; `pointer()`, along the axis or null; `wall?()`, the span a drop can land in; `margin?`, `speed?`, and `onScroll?(box)`. |
| `EdgeScrollBox` | `span()`, where the box shows along the axis; `scrollBy(delta)`, answering how far it actually moved. |
| `WheelDeltas` | `{ deltaX, deltaY, deltaMode }`, as a `WheelEvent` carries them; `deltaMode` 0 is pixels, 1 lines, 2 pages. |
| `WHEEL_LINE_PX` | `16`: a line's height in CSS px. |
| `wheelPixels(e, page)` | The deltas in CSS px, `page` being how far a page goes along each axis. |

`edgePush` is 0 while `p` is `margin` or more inside both ends, rises linearly to full strength at the nearer end,
and holds it past there, so overshooting never reverses the scroll. A span narrower than two margins pushes toward
the nearer end. A `margin` that is not above 0, or a `NaN` point, gives 0.

`createEdgeAutoScroll` runs that push for a drag. Each `frame` reads the pointer and, for the first box it pushes
that can still move, scrolls `push × speed × frame time`, a frame counting no more than 100 ms, so speed holds at
any frame rate. A box that answers 0 at its limit hands the scroll to the next one out. Boxes move by whole pixels,
the fraction carried. A `wall` holds a box once its end shows, and with no pointer, or no push, the frame scrolls
nothing and answers false. It owns no clock: `@weasel-js/ui`'s `useEdgeAutoScroll` steps it behind `useVisibleRaf`,
rebasing on resume, and `edgeScrollBoxes(el, axis)` gives it the DOM's scrolling boxes; `useReorderDragList`,
`Tree` and `ItemList`'s cut drags all run it.

## Presses

`pressStep(state, input)` is a press's hover-and-hold state machine. It returns `{ state, pressed }`, where
`pressed` says the input completed a press: a release over the control the press went down on.

| Export | Shape |
|---|---|
| `PressState` | `{ hovered, held, down }`: the pointer over the control, a press held on it, and a press that went down on it, over the control or dragged off. |
| `IDLE_PRESS` | All three false. |
| `PressInput` | `{ type: 'down' }`, `{ type: 'move' or 'up', inside }`, or `{ type: 'cancel', 'enter', or 'leave' }`. |
| `isPressKey(key)` | Whether a key presses a focused button: Enter or Space. |

A drag off the control lets go of `held` and a drag back takes it again, as a native button's `:active` does. A
`move` that changes nothing returns the state it was given.

## Hold-to-repeat

`createStepRepeat(step, spent, opts?)` returns a `StepRepeat<K>`: `start(key)` steps once now, then after the delay
once every interval until `stop()`; `held()` is the key held, or null. `start` replaces any hold.

| `StepRepeatOptions` | Default |
|---|---|
| `delayMs` | `REPEAT_DELAY_MS`, 400 |
| `everyMs` | `REPEAT_EVERY_MS`, 60 |
| `scheduler` | `timerScheduler` (only its `set` is read) |

- **Each option is read when it is next used**, so a getter can change it mid-hold.
- **`spent(key)` is asked before each repeated step**, and true ends the hold: a stepper at its bound may be
  disabled while held and never hear the release.
- **A `step` that stops or replaces the hold** ends the chain it was called from.

A `Scheduler` is `now()` and `set(fn, ms)`, which returns a cancel. `timerScheduler` is `Date.now` and
`@weasel-js/registry`'s `after`, which waits out a delay longer than one timer holds. Pass another to drive a hold
from a different clock or a test.

## Selection models

A selection model says which of a run of items are on, by index: what each item shows, what a press does, what a
sweep sets, and what the keyboard does. It is a different question from [§2.8](../02-foundations/08-selection-as-a-value.md),
which is ids and an anchor; a model is the on, off, or mixed state of a segmented bar's or a chip row's items.

| `SelectionSpec<V>` | Field | Default | Meaning |
|---|---|---|---|
| `SingleSelection` | `mode` | `'single'` | At most one item on. |
| | `value`, `onChange(next)` | | The value on, or null. |
| | `allowDeselect` | `false` | A press on the item that is on turns it off. |
| | `mixedValues` | | Values drawn mixed. A press on one chooses it. |
| | `followsFocus` | `true` | The arrows choose as they move; false moves focus only, and Space or Enter chooses. |
| `MultipleSelection` | `mode` | | `'multiple'`. |
| | `value`, `onChange(next)` | | The values on, as a list. |
| | `onInput(next)`, `onCancel()` | | A sweep's preview and abandonment, as the kit's edit callbacks have them (`docs/conventions.md`); without `onInput` the control draws the sweep. Either mode. |
| | `mixedValues` | | Neither on nor off, where the sources aggregated disagree. `value` wins where the two overlap. |

| Export | Returns |
|---|---|
| `createSelectionModel(spec, values)` | The spec's model over `values`, one per item in order. |
| `createEachSelectionModel(items)` | The model over `OwnSelection` items (`{ selected, mixed, onChange, onInput, onCancel }`), each owning a boolean. |
| `createLiveSelectionModel(current)` | The model `current()` gives at each call, so an edit begun at a press reports through the latest handler and value. A sweep's model. Its second argument is no longer read. |
| `selectionKeys(model, count, enabled?)` | What the keyboard does: `{ tabStop, landed(i) }` for a single selection that follows focus, else `{ activate(i, held) }`, which presses, or solos with `held.alt`. |
| `sweepFrom(model, from)` | A `SweepRun` (`reach(i)`, `apply`, `revert()`, `commit()`, `cancel()`, `drafted(i)`): each item reached is set to the opposite of whether item `from` was on. |
| `soloFrom(model, index, count, enabled?)` | An Alt-press: that item on and the others off, or every one on when that already holds. A single selection presses. |
| `soloSweepFrom(model, from, count, enabled?)` | An Alt-sweep: the items reached so far on and the others off, from the states at the press. |
| `refill(model, count, enabled?)` | Turns every enabled item on where none is on or mixed. |
| `refilling(model, count, enabled?)` | `model`, whose press on the one item still on turns every enabled item on instead of leaving none. |
| `soloChanges(states, keep)` | The switches whose value an Alt-click changes, by id: those in `keep` on and the others in `states` off, or all back on when that already holds. A switch not in `states` is left alone. |

A `SelectionModel` has `mode`, `followsFocus` (always false for `'multiple'`), `stateOf(i)` (a `SelectState`:
`'on'`, `'off'`, or `'mixed'`), `press(i)`, and `edit(from?)`. An edit is a `SelectionEdit`: `set(i, on)`,
`apply(changes)`, `revert()`, `commit()`, `cancel()`, and `drafted(i)`.

- **An edit is one edit under the edit callbacks.** Each step goes to the spec's `onInput` as it happens, from the
  edit's own copy, so a run faster than the component re-renders loses none; `apply` sends several changes as one.
  Without `onInput` the steps are a draft, which `drafted(i)` reads for the control to draw. `commit` reports the
  result once through `onChange`, or, where it changed nothing, as a release where it began. `cancel` sends where it
  began through `onInput`, then `onCancel`; where an item began mixed there is no one value to go back to, and
  `onCancel` comes alone. A press, a key and a solo report through `onChange` alone.
- **`edit(from)` continues an earlier model's edit**, over the value the caller holds now: a value no step reached
  keeps what the caller set meanwhile.
- **`enabled(i)` false**, where a function takes it, is an item nothing may choose, and that function leaves it
  alone. A mixed item counts as off for a solo.
- **Values compare as `Array.prototype.includes` does**: `NaN` is itself.

The pointer sweep that drives these is an action at the dispatcher's ambient tier, `createSweepAction` from
`@weasel-js/routing`, mounted on a row's own dispatcher ([§5.6](../05-input/06-the-dispatcher.md)); Alt read at its
press makes it a solo.

## Parameter sweeps

A `Sweep<V>` is a parameter's domain apart from how it is walked, for a scrubber and a stepped sequence over the
same values. It is unrelated to the pointer sweep above.

| Member or export | Meaning |
|---|---|
| `at(u)` | The value `u` of the way along, clamped to 0 to 1; a discrete domain answers its nearest step. Throws a `RangeError` for `NaN`. |
| `walk()` | Every step in order. May never end. |
| `label(value)` | How a value reads in a caption. |
| `SWEEP_CAP` | `256`. |
| `stepsOf(sweep, cap = SWEEP_CAP)` | `{ steps, capped }`: the first `cap` steps, and whether there were more. |
| `rangeSweep(spec)` | Numbers `from` to `to`, `step` apart (the last at or before `to`; `at` snaps to a step) or `count` evenly spaced (`at` continuous). `to` may be `Infinity` with `step`. |
| `valuesSweep(list, label = String)` | A list's values in order; `at` snaps to the nearest. |
| `framesSweep(span, options)` | A clock's run as elapsed ms, `options.every` apart from 0. |
| `sweepUntil(sweep, done)` | `sweep` walked up to the step before the first `done(value, index)` accepts. |

A `FrameSpan` is `duration` (ms per pass; omitted, endless), `loop` (`true` endless, `false` one pass, or a count,
below 1 read as one), and `origin`, the time 0 is labeled as; a clock's `ClockSpec` is one
([§8.1](../08-motion/01-clocks.md)). `FrameOptions` are `every`, `passes` (`'first'`, the default, or `'all'`), and
`label`. A run that ends shows its last frame; a pass that loops back stops short of its end. Numbers are labeled to
twelve digits, and frames as `"<ms> ms"` after `origin`. `rangeSweep`, `valuesSweep`, `framesSweep`, `stepsOf`, and
`at` on an endless range or run throw a `RangeError` for input they cannot walk.

## How a text edit ends

| Export | Signature |
|---|---|
| `createControlEdits(host)` | One edit at a time of a control's value (`ControlEdits`): `begin(part?)` opens it (`Edit`: `input`, `draft`, `commit`, `cancel`), `step` is a whole one, `nested` drives one from a control inside, and `shown()` is what to draw. Sends `onInput`, `onChange` and `onCancel` as each ending owes them. |
| `editEnd(cause, shape?)` | `'commit'`, `'cancel'` (an `EditEnd`), or null when `cause` leaves the edit open. |
| `EditCause` | `'blur'`, or `{ key, shift? }`. |
| `EditEndShape` | `escape` (what Escape does, default `'cancel'`) and `multiline`. |
| `imeKey(e)` | Whether a keydown, read as a `KeySource` (`key`, `isComposing`, `keyCode`), belongs to an input method. |

Blur and Enter commit, and Escape cancels unless the shape says otherwise. In a `multiline` field Shift+Enter
leaves the edit open, to type a line break. A key `imeKey` claims is the caller's to hold back: Enter there confirms
a candidate. It is true for `isComposing`, `keyCode` 229 (Safari's composition-ending Enter), `'Process'`, and
`'Dead'`. Caret movement stays with each field.

## The measure and draw contract

`HeadlessComponent<S, L, T, O>` is the contract a control implements on every target it is drawn on.

```ts
interface HeadlessComponent<S, L, T, O> {
  measure(state: S, constraints: Constraints, env: MeasureEnv): Measured<L>;
  draw(state: S, target: T): O;
}
```

- **`measure` is shared code.** It reads only the state and the target's `MeasureEnv`, so a DOM component and a
  HUD widget measuring one state in one theme answer the same box, and a host can lay either out before it exists.
- **`draw` is per target**, and its output is the target's own: a React element for the DOM, draw commands for a
  HUD. It is not handed the measured box. A target that positions by coordinates calls `measure` itself with its
  bounds as `exactly(w, h)`; the DOM lays its parts out with CSS from the tokens `measure` reads.
- **Both halves read which parts a state shows from one function** (`buttonParts`, `listMode`), so neither target
  can show a part the other lacks.

| Export | Shape |
|---|---|
| `Constraints` | `minWidth`, `maxWidth`, `minHeight`, `maxHeight`, in CSS px. `Infinity` for a max leaves that axis free. |
| `UNBOUNDED`, `exactly(width, height)`, `fixedWidth(width)` | No bound; a fixed rectangle; a fixed width at any height. |
| `Measured<L>` | `width`, `height`, `baseline` (top to the first line's alphabetic baseline, or the bottom edge with no text), and `layout`, the component's own shape, relative to the box's top left. |
| `MeasureEnv` | `token(name)` (a token's value, or undefined), `text(text, font)` (a `TextExtent`), and optional `family()`, the family the target sets text in, and `direction()`, `'ltr'` (the default) or `'rtl'`. |
| `FontSpec` | `family` (a CSS family list), `size`, `weight`, `style` (default `'normal'`). |
| `TextExtent` | `width`, `ascent`, `descent`, and optional `capHeight`, where the target trims a label to its capitals. |

| Helper | Returns |
|---|---|
| `envPx(env, name, fallback?)` | A px token as a number, a unitless 0 included; else `fallback`, a number or another token's name. Throws where neither is a px length. |
| `envNumber(env, name, fallback)` | A unitless numeric token, else `fallback`. A length or a percentage falls back. |
| `envFontWeight(env, name, fallback)` | A weight token, `normal` as 400 and `bold` as 700, else `fallback` (outside 1 to 1000, or `bolder` and `lighter`). |
| `envFamily(env)` | `env.family()`, else the `--wzl-font-ui` token. |
| `collapseLabelWhitespace(text)` | The text a label is measured as: each run of whitespace one space, with none at the ends. |
| `centeredBaseline(boxHeight, lineHeight, extent)` | The baseline of a line centered in a box, by CSS's half-leading model. |
| `offsetRect(r, dx, dy)` | `r` moved. |

Every measure that answers part rects (`measureButton`, `measureRowList`, `measureMenuPanel`) lays them out in the env's
direction: under `'rtl'` the box is the same, and the first part sits at the right, as CSS puts it. Rects stay relative to
the box's top left either way. `mirrorRect(rect, width)` does the same to a rect of your own. A line of rows running left
is hit through `rowListAlong(layout, point)`, which gives `gapAt` a point on the scale of `rowSpansOf`.

A DOM target's env is `createDomMeasureEnv(element)` from `@weasel-js/ui`, reading tokens and the direction from the element's
computed style; a HUD's is `hudMeasureEnv` from `@weasel-js/hud`.

### Measured components

| Component | Measure | DOM | HUD |
|---|---|---|---|
| Button | `measureButton(face, c, env)` | `domButton` | `hudButton` |
| Row list | `measureRowList(face, c, env)` | `domItemList` | `hudItemList` |
| Menu panel | `measureMenuPanel(face, c, env)` | The menu stylesheet, from the same tokens | `@weasel-js/hud`'s menu widget |

**Button.** A `ButtonFace<I>` is `label` (the text measured; absent, no label part), `size` (a `ButtonSize`:
`'xs'`, `'sm'`, or `'md'`, default `'md'`; only a button takes `xs`), `iconOnly`, `icon`, `leadingIcon`,
`trailingIcon`, and `loading`. `I` is however a target names an icon; measuring only asks whether one is there.
`buttonParts(face)` is the `ButtonPart`s shown, in order: an icon-only button is `spinner` or `icon` alone,
otherwise `spinner` (loading) or `leading`, then `label`, then `trailing`. `buttonMetrics(env, size = 'md',
iconOnly = false)` reads the tokens below; `--wzl-button-h`, `--wzl-button-pad-x`, `--wzl-button-icon-size`, and
`--wzl-button-font-weight` override them, and the gap is `--wzl-space-3`. The spinner is `BUTTON_SPINNER_SIZE`, 14.

| `ButtonSize` | Height | Side padding | Icon | Font size |
|---|---|---|---|---|
| `xs` | `--wzl-control-h-xs` | `--wzl-space-2` | 12 | `--wzl-font-size-sm` |
| `sm` | `--wzl-control-h-sm` | `--wzl-space-4` | 12 | `--wzl-font-size-sm` |
| `md` | `--wzl-control-h` | `--wzl-space-6` | 14 | `--wzl-font-size` |

`measureButton` gives a `ButtonLayout` (`parts`, each `{ part, rect }`, and `metrics`). The box is the control
height by the parts' widths, gaps, and side padding, held to the constraints; an icon-only button is square with no
padding. The parts are centered. In a box too narrow for them the label gives up width first, down to none.

**Row list.** `listMode(input)` gives a `ListMode` from a `ListModeInput` (`selectionMode`, `activatable`,
`controls`): `'grid'` when a row holds controls or rows activate without selecting, else `'listbox'` when they
select, else `'list'`. `LIST_ROLES` maps each mode to its ARIA container and row roles (`list`/`listitem`,
`listbox`/`option`, `grid`/`row`). A `RowListFace` is `rows`, each a `RowFace` (`id`, `label`, `leadingWidth`,
`trailingWidth`), and `empty`, the text shown with no rows (default an em dash). Rows are `--wzl-control-h` tall,
`ROW_GAP` (1 px) apart, and as wide as the widest row; `measureRowList` gives a `RowListLayout` of `RowBox`es
(`rect`, `leading`, `label`, `trailing`) or, with no rows, the `empty` rect and its wrapped `emptyLines`.
`rowAtY(layout, y)` is the row under list-local `y`, or null between rows and past either end.

**Menu panel.** A `MenuPanelFace` is `rows`, each a `MenuRowFace`: `{ kind: 'separator' }`, or
`{ kind: 'row', label, trailing, current }`, where a string `trailing` (a shortcut) is measured and a number (a
caret, a value field) is a width, and a `current` row is measured bold. The panel is never narrower than
`MENU_MIN_WIDTH` (180, border included); `MENU_BORDER_WIDTH` is 1, `MENU_ICON_SIZE` 16, and `MENU_CARET_SIZE` 10.
Rows are `--wzl-control-h-sm` tall. `menuPanelMetrics(env)` gives the `MenuPanelMetrics`, `menuRowSpans(kinds, m)`
each line's `{ y, h }` from the kinds alone (what hit testing needs), and `menuRowAtY(spans, y)` the line under
panel-local `y`, or null in the padding. `measureMenuPanel` gives a `MenuPanelLayout` of `MenuRowBox`es: a row's
`rect`, `icon`, `label`, and `trailing`, or a separator's `rect` and its 1 px `line`.

## Focus scopes

`FocusScope<T>` is keyboard focus over a set of targets, whatever draws them. A `Hud` from `@weasel-js/hud` is one
over its widgets, and `createDomFocusScope(root)` from `@weasel-js/ui` is one over the elements under `root`, so
code that moves or reads focus is written once for both. Both order targets with `tabSort` and `tabStep` above.

| Member | Meaning |
|---|---|
| `focused` | The target holding focus, or null. One per scope. |
| `focusVisible` | Whether it shows its focus ring: the scope's `:focus-visible`. |
| `focus(target, options?)` | Focus `target`, or blur with null. Returns whether `target` now holds focus; false, and focus unchanged, when it is not in the scope or cannot take focus. |
| `moveFocus(direction, options?)` | One step through `tabOrder(direction)`, passing over a target that will not take focus. Returns the target that took it. From nothing, `'next'` lands on the first and `'prev'` on the last; past either end the scope blurs and returns null. |
| `tabOrder(direction?)` | The targets Tab visits, in order. With `'prev'`, the ones Shift+Tab visits, which differ where a stop depends on the way in: an unchecked radio group is entered at its last radio going back. |
| `subscribeFocus(fn)` | Calls `fn` whenever the focused target changes. Returns an unsubscribe. |

`FocusScopeOptions` is `{ visible }`: whether the target shows its ring. The default is false for `focus` (a press)
and true for `moveFocus` (a keyboard move).

## Holds and control size

A `Hold` is a restriction a control is under, disabled or read-only, set on the control or on a scope around it:
`{ on, reason? }`. `NO_HOLD` is `{ on: false }`, frozen.

| Function | Returns |
|---|---|
| `nestHold(outer, on, reason?)` | The hold one level adds inside `outer`: a scope in another, or a control in its scopes. |
| `controlAccess(disabled, readOnly = NO_HOLD)` | A `ControlAccess`: `state` (`'enabled'`, `'disabled'`, or `'readOnly'`), `reachable`, and `reason`. |

- **Any level that is on holds everything inside it.** An inner `on: false` adds nothing, so it cannot lift an
  outer hold, and `nestHold` returns `outer` itself.
- **A level's reason counts only while it is on, and the nearest wins.**
- **Disabled beats read-only.** `reachable` is false only for a disabled control with no reason: it leaves the tab
  order and shows no tooltip. A disabled control with a reason, and a read-only one, stay focusable and refuse
  changes.

`@weasel-js/ui`'s `<Disabled>` and `<ReadOnly>` scopes and `useControlAccess` are these rules in React
([§11.1](01-the-ui-kit.md#holds-disabled-and-read-only)).

`ControlSize` is `'sm'` (compact, for dense chrome) or `'md'` (the default). `resolveControlSize(own, scope,
fallback = 'md')` is the control's own size, else the nearest scope's, else `fallback`; a host passes only the
innermost scope it has. `controlSizeBelow(size)` is one step smaller for a control nested in another: `md` gives
`sm`, and `sm` gives itself.

## Cuts

A cut is a bar between a list's rows that splits them into groups. It is named by the id of the first row of the
group below it, not by a gap index, so rows inserted or removed elsewhere leave the groups as they were, and moving
that row carries the boundary with it. The cuts are a `string[]` the caller keeps.

| Function | Returns |
|---|---|
| `cutPlacesIn(ids, cuts, rules?)` | The cuts that split `ids`, in list order, as `CutPlace`s: `cut`, `gap` (its row's index), and `slot` (its index in `cuts`, to key its element across moves). |
| `groupsOf(ids, cuts, rules?)` | The `CutGroup`s: `index`, `ids`, and `cut`, the one above it, null for the first. One group with nothing splitting; none for no rows. |
| `cutRangeIn(ids, cuts, cut, rules?)` | A `CutRange` (`gap`, `min`, `max`): where `cut` may move. Null for a cut that splits nothing. |
| `withCutMoved(ids, cuts, cut, gap, rules?)` | `cuts` with `cut` moved to gap `gap`, rounded and held to its range, in the same slot. |
| `withCut(ids, cuts, at, rules?)` | `cuts` with a cut added above row `at`. |
| `withoutCut(cuts, cut)` | `cuts` without `cut`, joining the groups either side. |
| `gapAt(spans, at)` | The gap nearest `at` along the list's axis: how many `RowSpan`s (`{ start, end }`) have their midpoint before it. |

- **`CutRules` is `{ minGroup }`**, the fewest rows a group may hold, default 1: no group is empty and no cut sits
  at either end. 0 lets the first group be empty, so a cut may name the first row.
- **A cut whose row is gone, or is the first row** (unless `minGroup` is 0), splits nothing and is kept, so a row
  filtered out for a while keeps its cut. A row named twice counts once.
- **An edit returns the array it was given when nothing changes.** `withCut` returns it for the first row, a row
  that already has a cut, a row not in `ids`, or a cut that would leave a group under `minGroup`. A cut already
  closer to a neighbor than `minGroup` may stay where it is.

`@weasel-js/ui`'s `ItemList` draws and drags its cuts on these.

## Read from

`packages/ui-input/package.json`, `README.md`, and in `packages/ui-input/src/`, `index.ts`, `list.ts`, `tree.ts`,
`heldAt.ts`, `typeahead.ts`, `tabOrder.ts`, `spatial.ts`, `keySteps.ts`, `slider.ts`, `span.ts`, `grid.ts`,
`reorder.ts`, `edgeScroll.ts`, `edgeAutoScroll.ts`, `wheel.ts`, `press.ts`, `stepRepeat.ts`, `scheduler.ts`, `selection.ts`,
`createLiveSelectionModel.ts`, `solo.ts`, `sweep.ts`, `controlEdits.ts`, and `textCommit.ts`; `packages/ui-logic/package.json`,
`README.md`, and in `packages/ui-logic/src/`, `index.ts`, `measure.ts`, `focus.ts`, `hold.ts`, `controlSize.ts`,
`cuts.ts`, `button.ts`, `rowList.ts`, and `menuPanel.ts`; the consumers' calls in
`packages/ui/src/components/Button/Button.tsx` (`domButton`), `packages/ui/src/createDomMeasureEnv.ts`,
`packages/ui/src/createDomFocusScope.ts`, `packages/hud/src/widgets/button.ts` (`hudButton`), and
`packages/hud/src/hud.ts`; and the "Interaction" section of `docs/taxonomy.md` (2026-12-13).
