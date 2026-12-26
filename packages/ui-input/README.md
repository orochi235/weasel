# @weasel-js/ui-input

What a key or a pointer does to a control, as pure functions over numbers, keys and boxes: arrow steps, sliders
and windowed tracks, a list's roving highlight and typeahead, a tree's keys, selection, grid tiling, reorder and
drop gaps, edge scroll, focus order and directional focus, how a text field's edit ends. A DOM component and a
canvas-drawn widget run the same rule and each draws the result its own way. No React, no DOM.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/ui-input).

## Install

```sh
npm install @weasel-js/ui-input
```

## Usage

```ts
import { EMPTY_TYPEAHEAD, rovingKey, typeaheadStep } from '@weasel-js/ui-input';

type Row = { name: string; heading?: boolean };
const shape = { canStop: (r: Row) => !r.heading, label: (r: Row) => r.name };

let at: number | null = null;
let typed = EMPTY_TYPEAHEAD;

function onKey(rows: readonly Row[], key: string): void {
  const r = rovingKey(rows, at, key, shape);      // arrows, Home, End
  if (r.handled) { at = r.at; return; }
  if (key.length === 1) {
    const t = typeaheadStep(rows, at, typed, key, Date.now(), shape);
    typed = t.buffer;
    if (t.hit !== null) at = t.hit;
  }
}
```

A list's shape says which items the highlight can land on (`canStop`), which arrows move it
(`orientation`, vertical by default, or `'both'` for all four), whether Left and Right swap for a
right-to-left layout (`dir`), and whether it wraps at the ends (`wrap`, on by default).
`@weasel-js/menu` runs every menu level on these.

## Trees and rows

`treeKey` is a tree's Right and Left, the WAI-ARIA way: Right opens a closed branch or steps to
its first child, Left closes an open branch or steps to the parent. Its `TreeShape` says which
items are branches, which are open, and which is whose child.

`rowKey` is every key a list of rows answers, in one place: Cmd/Ctrl+A, the arrows with Home and
End (Shift extends), a tree's Right and Left, Enter and Space, and typeahead. It returns what the
key asks for (`selectAll`, `move`, `toggle`, `activate`, `type`) and the caller carries it out.
`@weasel-js/ui`'s `ItemList` and `Tree` run on it.

## Focus

`tabSort(targets, declared)` is Tab order, targets that declare a place first, and `tabStep` is one Tab step
through it. The `FocusScope`s of `@weasel-js/hud` and `@weasel-js/ui` (`createDomFocusScope`) move focus by them.

Targets placed freely, with no row or grid to walk, take the arrows by where they sit. `nearestToward(from, targets,
heading)` is the index of the target focus moves to: the cheapest by `headingCost`, which adds the travel along the
heading to twice the drift across it, so a target straight ahead beats a nearer one off to the side. `headingOf(key)`
reads the heading off an arrow key.

## Selection and grids

`createSelectionModel(spec, values)` is which of a run of items are on: one value or `null` (`mode: 'single'`, which may
`allowDeselect` and may not follow focus), or a list of them (`'multiple'`), either with `mixedValues`, where the
sources disagree. `createEachSelectionModel(items)` is the same over items that each own a boolean. The model says each
item's state (`'on'`, `'off'`, `'mixed'`), what a press does, and runs an `edit`, a run of changes from its own
copy that it can revert, reported through the edit callbacks: each step to the spec's `onInput`, or held as a draft
without one, then `commit` to `onChange` or `cancel` to `onCancel`; `sweepFrom` is a sweep's, setting each item it
reaches to the opposite of whether the pressed one was on. `selectionKeys` says what the keyboard does with it.

`tileGrid(count, { columns, lastRow })` lays a run of same-size items out as a grid, a short last row at its start,
centered, at its end, or stretched across (`'fill'`): its tracks, each item's span, and which of the grid's outer
corners each item sits on. `rovingGridTarget` walks such a grid with the arrows, Up and Down landing on the item
drawn under this one, by `gridLayout`'s per-row offsets and widths; `tileKey` does the same for `count` items
tiled by a spec. `@weasel-js/ui`'s `SegmentedBar`, `SwatchGrid`, and `ToolGroup`
run on these.

## Steps and sliders

`arrowSteps` and `rangeKey` are what an arrow key asks for: one step, or `COARSE_STEPS`
(ten) with Shift or a Page key, and Home and End for a range's ends. `sliderKey` turns one key into
a thumb's next value, by step or by whole stops, across an endless end and inside its neighbors;
`@weasel-js/ui`'s `Slider` runs on it. Under `strict` the thumb rests only on a stop, one of those
`reachableStops` answers. The same keys on a plane, as a `{ dx, dy }` move, are
`arrowMove` in `@weasel-js/quantity`.

`sliderAt(f, shape)` is the pointer's half: the value picked at fraction `f` of the track, on the
step grid, inside `min` to `max`, and pulled onto a stop within `pull` unless `free`. The shape
carries a `TrackMap`, the two-way map between a value and its place along the track, so the rule
does not care what the track is. `spanMap(span)` lays a `Span` along it linearly, `evenMap(stops)`
gives every gap between stops the same length, and a caller with a scale of its own writes the two
functions itself. `attract` is the pull alone: the nearest stop within a tolerance, measured along
the track with a map or in the value's own units without one.

A track need not show its whole range. A `Span` is a stretch of values, and a track that shows
one span of a longer range is a windowed track: `spanPan` and `spanZoom` move the window inside
its bounds, `spanZoom` about a value that keeps its place, and `spanFraction` and `spanShare` put a
value and a length at their fractions of it. Values outside the window map to places off the
track's ends, so a thumb can sit out of view and a drag can carry one there.

```ts
const window = { from: 2000, to: 3000 };
const track = { min: 0, max: Infinity, ...spanMap(window) };
sliderAt(0.5, track);                                        // 2500
sliderAt(0.52, { ...track, stops: [2510], pull: 6 / 400 });  // 2510, within 6px on a 400px track
spanZoom(window, 2500, 0.5, { from: 0, to: 10_000 });        // { from: 2250, to: 2750 }
```

`@weasel-js/ui`'s `Timeline` runs its lanes and ruler on these: a lane is a track windowed onto the
timeline, its keys the thumbs and every other key's time a stop.

## Edits

`createControlEdits(host)` is one edit of a control's value, whatever drives it: what `onInput`, `onChange` and
`onCancel` are each sent, and when. `begin(part)` opens an edit of one part of the value, `input` previews, and
`commit` or `cancel` ends it. A commit that changed nothing is a cancel, a cancel puts back the exact start, and every
value sent keeps the owner's own changes to the rest. The host answers the value, the callbacks, and whether the
control refuses edits, read live.

```ts
import { createControlEdits } from '@weasel-js/ui-input';

let value = { x: 10, y: 20 };
const edits = createControlEdits<typeof value>({
  value: () => value,
  callbacks: () => ({ onInput: (v) => { value = v; }, onChange: save }),
  refuses: () => locked,
  redraw: draw,
});

const x = { read: (v: typeof value) => v.x, write: (v: typeof value, x: number) => ({ ...v, x }) };
const drag = edits.begin(x);       // null while another edit runs, or while locked
drag?.input(14);                   // onInput({ x: 14, y: 20 })
drag?.commit(15);                  // onInput({ x: 15, … }), onChange({ x: 15, … })
edits.step(16, x);                 // a key step: a whole edit at once
```

For a caller with no `onInput`, the edit is a draft and `shown()` is what to draw. `nested(key, open)` gives a control
drawn inside this one its three callbacks, driving an edit of this value. `@weasel-js/ui`'s gradient and mesh handles
run on it.

## Text fields

`editEnd(cause, shape)` says how a text field's edit ends: Enter and blur commit, Escape cancels.
A field's shape can make Escape commit too, and a `multiline` one leaves Shift+Enter to type a
line break. Caret movement stays with each field: a DOM field gets it from the browser.

## Reorder

Moving items within a list, whether it is drawn in the DOM or on a canvas. A destination is a gap counted before
anything is taken out: 0 before the first item, `length` after the last. `moveItems(items, at, to)` moves the items at
indices `at` into gap `to`; for a list `length` long, `movedIndex(at, to, length)` is where the first of them lands and
`isNoopDrop(at, to, length)` says whether they stay where they are; `nudgeGap` is the gap a one-place move takes them to, and `nudgeOf` reads the Alt+arrow chord that asks for one. A pointer finds its gap by
`gapByMidpoint`, for items side by side, each split at its middle, or by `nearestGap`, for gaps drawn at places of
their own. `dropBand(f, band)` says which part of one item the pointer is over: before it, after it, or, with a
`band` under a half, into it. `dropSide(gap, i, count)` says which edge of row `i` draws the seam for a drop in
`gap`: its top for the gap before it, the last row's bottom for the end gap.

A drag near the edge of a scrolling box scrolls it. `edgePush(span, p, margin)` is how hard, from -1 to 1: nothing
until the pointer is within `margin` of an end, full strength at the end and past it. `edgeScroll(bounds, point)`
reads both axes of a box; multiply by a top speed.

`createEdgeAutoScroll({ boxes, pointer, wall, onScroll })` runs that scroll for a drag: step its `frame(time)` from a
frame loop while it answers true, and it scrolls the innermost box the pointer pushes that can still move, at
`EDGE_SCROLL_SPEED` px/s at full push scaled by frame time, by whole pixels. A `wall` stops a box once the end of what
the drag can land on shows. `rebase()` after the loop was suspended, so the gap scrolls nothing. `@weasel-js/ui`'s
`useEdgeAutoScroll` runs it on the DOM's scrolling ancestors, and every reorder drag there takes it.

## Presses

`pressStep(state, input)` is a press's hover-and-hold state machine, from `IDLE_PRESS`: a press completes on a
release over the control it went down on, and a drag off lets go of the hold until it comes back. `isPressKey` says
whether a key presses a focused button: Enter or Space. `@weasel-js/hud`'s buttons and lists press through it.

## Hold-to-repeat

`createStepRepeat(step, spent, opts)` is a held stepper: `start(key)` steps once, then after
`REPEAT_DELAY_MS` once every `REPEAT_EVERY_MS` until `stop()`, or until `spent(key)` says the value
has nowhere left to go. Time comes from a `Scheduler` (`now`, and `set` returning a cancel), by
default `timerScheduler`; pass your own to drive it from another clock or a test. `@weasel-js/ui`'s
number field steppers and `@weasel-js/hud`'s menu number chips both hold through it.

## License

MIT
