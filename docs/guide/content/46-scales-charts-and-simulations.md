# 46. Scales, charts, and simulations

After the side examples of Chapters 41 to 45, the book comes back to Stoat itself, the editor as Chapter 40 left
it. This chapter gives it a bar chart: a node in the document, saved, undone, and exported with the rest of it, and
edited by dragging the top of a bar. `@weasel-js/scale` maps values to positions and back, and `@weasel-js/plot`
compiles a chart's spec into nodes. Two related packages follow that Stoat does not use, each with the reason: data
joins from `@weasel-js/d3`, and simulations from `@weasel-js/simulation`.

```weasel-embed
chapter: 46
width: 832
height: 756
```

Choose Edit, then Add chart. A chart titled Boxes made lands in the middle of the page in view, on a white panel:
five bars over Mon to Fri, on a scale from 0 to 10. Point at the top of a bar and the cursor turns to an
up-and-down arrow. Drag it, and the bar follows the pointer in steps of 0.2, held between 0 and 10. On release the
History panel gains Edit value, and Undo puts the bar back. A drag anywhere else on the chart moves it whole, as it
moves a group. Reload the page and the chart is still there.

## Scales

A bar is as tall as its value says, and a drag of it reads a value back from a height. A **scale** does both: it
maps a value from its **domain**, the values it takes, onto its **range**, the drawing units it gives out, and
back. `linearScale({ domain: [0, 10], range: [200, 100] })` puts 0 at 200 and 10 at 100: a range may run either
way, and a chart's value axis runs up the screen, so its range starts at the foot. Every scale answers:

| Member | Answers |
|---|---|
| `position(value)` | Where `value` sits along the range. |
| `invert(at)` | The value at `at`, on a scale over numbers; a band scale answers the nearest band's key. |
| `ticks(count)` | The values an axis marks, about `count` of them. |
| `format(value)`, `tickFormat(count)` | A tick written as its label reads it, at the precision the ticks need. |

| Builder | Domain | Use |
|---|---|---|
| `linearScale` | Numbers | Values spaced evenly. Adds `tickStep()` and `spacedTicks`. |
| `logScale` | Numbers above zero | Values spread over powers of ten. |
| `powScale`, `warpScale` | Numbers | A power, or any monotonic function and its inverse. |
| `timeScale` | Milliseconds since the epoch | Dates, ticked in UTC. |
| `bandScale` | Strings | Categories, each a band `bandwidth` across, with padding between. |

A linear scale ticks on a round step, 1, 2, or 5 times a power of ten: `tickStep()` cuts 0 to 10 into steps of 2,
so Stoat's value axis is marked at 0, 2, 4, 6, 8, and 10. `niceDomain(domain)` widens a domain to whole steps,
which is how a chart fits an axis to its data.

Three more builders make mappings that are not a `Scale`, so `axisMarks`, below, draws no axis from one.
`ordinalScale` maps keys to values in turn, as a series takes its color. `polarScale` places a value along each of
several spokes from a center, as a radar chart's axes are. `rampScale` reads a ramp, such as a gradient's colors,
at a value's place in its domain, as a heat map's cells are colored.
[Scales](reference/10-other-spaces/02-scales-and-charts.md#scales) lists every option and the rules that bite.

**A scale answers in the geometry it lives in.** It gives one number along its range and says nothing about which
direction that runs: the host lays the range along whatever axis of its own space it likes. `axisTicks` answers an
axis as values, positions, and labels for any renderer to place, and a chart's `PlotFrame` lets a host whose chart
stands on a plane in 3D (Chapter 45) cast the pointer into the chart and its handles back out. The mark builders
and `plotSpecs`, below, are 2D: they make paths and rect poses.
[Scales and marks in 3D](reference/10-other-spaces/02-scales-and-charts.md#scales-and-marks-in-3d) says where the
seam is kept and where it is not yet.

## Marks

A **mark** is one drawn part of a chart, a bar, a point, a line, an axis tick, or a label, as a scene node whose
data keeps the **datum** it stands for. Its data is `plotMark: { kind, key, datum }` beside the fields the kit's
painters draw from: `path`, `fill`, `stroke`, and `text`. That is all a painter needs, so the plot package
registers none of its own. A bar is a `path`, drawn by core's built-in path painter (Chapter 2), and a label is
text, drawn by the text preset's (Chapter 26). The first bar of Stoat's chart keeps
`{ series: 0, index: 0, value: 3, category: 'Mon' }`, so a press on it reaches its value.

Each kind of mark has a builder, `barMark`, `pointMark`, `lineMark`, `ruleMark`, `areaMark`, `arcMark`,
`ribbonMark`, `spanMark`, and `textMark`, which answers a `PlotMark`: a key, a box in the chart's own coordinates,
and the data. `axisMarks` draws an axis from any scale: grid lines, the rule, ticks, labels, and a title.

A chart's nodes join Stoat's union of node data. None has a role, so code that tells Stoat's nodes apart by `role`
passes them by:

```ts
--8<-- "stoat/src/steps/46-chart/chart.ts:chart-root-data"
```

## A chart is a node

A **chart** is a group whose data holds its spec, `PlotData`, with its marks as plain nodes under it, in its frame.
`plotSpecs(data, { id, box, parent, layer, theme, measure })` compiles a spec into those nodes: the root, a group
filling `box` in `parent`'s frame, then each mark in drawing order, each with the id `<root>/<key>`. Stoat puts the
root under a page and adds every node in one batch, so "Add chart" is one undo entry (Chapter 7):

```ts
--8<-- "stoat/src/steps/46-chart/chart.ts:add-chart"
```

The root keeps a `background` and `border` beside its spec: the panel and outline core's group painter draws under
a group's children, as it draws Stoat's own group. Without the panel the boxes under the chart would show through
it.

Stoat's chart is one of several kinds. `PlotData` is a union of specs told apart by `kind`, and
`compilePlot(data, size, theme, measure)` lays any of them out in a box of `size` through that kind's compiler:

| `kind` | Draws | A drag edits |
|---|---|---|
| `xychart` | Bars and lines over categories or a numeric range | A bar's end, a line's point |
| `gantt` | Tasks on a time axis | A task's start, or its end from a handle on its right edge |
| `timeline` | Periods in columns | A period's place in the order |
| `pie` | Slices and a legend | Nothing; labels and values are typed |
| `quadrant` | Points in a unit square | A point |
| `journey` | Steps scored 1 to 5 | A score, to the whole number under the pointer |
| `gitgraph` | Commits and branches | Nothing; tags and the title are typed |
| `sankey` | Flows between columns | Nothing; values and labels are typed |
| `packet` | A packet's fields by bit | Nothing; labels are typed |
| `radar` | Curves on spokes | A point along its spoke |

Each kind's own compiler also answers its layout. `compileXyChart` answers an `XyLayout`: the plot area inside the
axes, the value scale, and the middle of each category's band. Stoat's chart is one series of bars, its value axis
fixed at both ends; an end left out fits the values, zero included, and widens to whole steps:

```ts
--8<-- "stoat/src/steps/46-chart/chart.ts:first-chart"
```

The `theme` handed to `plotSpecs` is the colors a chart is drawn in, by role, and its face. It is plain strings, so
the root keeps it. `plotThemeFrom(resolved, font)` reads one from a theme's tokens (Chapter 31): text in
`--wzl-fg`, axes in `--wzl-border-strong`, grid lines in `--wzl-border`, and series in the swatches from sky
onward. Text paints only in a registered family, so Stoat passes its own:

```ts
--8<-- "stoat/src/steps/46-chart/chart.ts:chart-theme"
```

`replacePlotData(scene, rootId, data, opts)` puts a new spec in the root and compiles its marks again, in one
batch. Nothing else rebuilds them: a mark is a plain node, not a derived one, so one moved inside the chart after a
double-click enters it (Chapter 22) stays moved until the chart's next edit.
[A chart is a node](reference/10-other-spaces/02-scales-and-charts.md#a-chart-is-a-node) has the rest.

## Editing a chart on the canvas

A drag of a bar proposes a new spec, and the release puts it in the root with `replacePlotData`.
`createPlotEditingContribution({ scene })` is the whole of that, as one contribution (Chapter 17). It carries a
**handle layer**, a hit-only affordance layer with a region at each handle (Chapter 18), and is live only for input
that hits it. A drag on a handle runs `plot.editValue`. A press or a click on one runs an action that does nothing,
so it reaches neither the marquee nor a pan, and a double-click opens chart text under the point.

Each kind's editor, `plotEditorOf(data)`, says which marks carry a handle and what a drag proposes. An `xychart`
bar has one at the end away from its baseline, taking a press within 6 pixels, with an up-and-down cursor.
`plot.editValue` is an ongoing action (Chapter 14). Each move reads the pointer into the chart's coordinates and
proposes a spec: the bar's value set to `xyValueAt(layout.value, at.y, data.y)`, the scale's `invert` at that
point, rounded to a tenth of the tick step and held inside the ends the axis sets. Every mark the proposal redraws
is shown as a preview, and the release commits it with `replacePlotData`, labeled Edit value. A click that does not
move commits nothing.

The contribution reads the scene it edits, so Stoat makes it in a preset's `build`, from the canvas the preset runs
on, and its own preset includes that one:

```ts
--8<-- "stoat/src/steps/46-chart/chart.ts:chart-preset"
```

```ts
--8<-- "stoat/src/steps/46-chart/preset.ts:includes"
```

Both canvases run Stoat's preset, so a bar can be dragged in the overview too.

Text needs one more step. A label of a chart is the spec's text, so an edit to the mark itself would be lost at the
chart's next compile. WeaselChart folds a text edit into the spec with `foldPlotText`, which needs the scene as the
edit closes. Stoat's text preset is made once for every scene, so it opens no chart's text instead:

```ts
--8<-- "stoat/src/steps/46-chart/preset.ts:text-preset"
```

`PlotView` is one chart on a canvas of its own with all of this wired, as the site's `PlotXyChartDemo` uses it.
[Editing by dragging marks](reference/10-other-spaces/02-scales-and-charts.md#editing-by-dragging-marks) has the
options and the text edits.

## Data joins

A chart is compiled from its spec. The other way to draw from data is to bind the data to nodes directly. A **data
join** binds an array of data to marks by key, as d3 binds data to elements.
`d3Bind(scene, data, { key, layer, animator })` returns a builder: `.pose(fn)` and `.payload(fn)` map each datum to
a pose and to node data, and `.join()` writes the difference. A datum whose key names no node **enters** as a new
mark, one whose key names a mark **updates** it, and a mark on the layer that no datum names **exits**, removed
unless `.exit(fn)` takes it over. The join is one batch, so one undo entry, and answers a selection of the bound
nodes in data order.

A selection's `.transition()` tweens its nodes on the animator (Chapter 41). `.duration(ms)`, `.ease(fn)`,
`.delay(fn)` per item, and `.pose(fn)` shape it, `.remove()` deletes each node as it ends, and `.end()` starts the
chain and answers a promise. Unlike Chapter 42's motion it writes the scene as it goes: each frame is a bare
`setPose`, recorded as any is, so a transition fills the history unless the scene's coalescing window merges its
writes. The site's `D3SortableDemo` joins a list of bars and staggers their move.

Stoat has no join, because **a binding owns every mark on its layer**: any leaf there that the data does not name
exits, whoever added it, and Stoat keeps all its content on one layer, box labels included. A chart needs none
either, since its marks are compiled from its spec. [Data joins](reference/08-motion/09-data-joins.md) has every
rule.

## Simulations

A **simulation** moves nodes under forces until they come to rest: a force-directed layout, or motion physical
enough to read as such. `createSimulation({ nodes, forces })` is an integrator and nothing else. Its nodes are
d3-force's node shape, `x` and `y` with velocities `vx` and `vy` and pins `fx` and `fy`, and its forces are
d3-force's protocol: a function of `alpha`, with an optional `initialize(nodes, random)`. So d3-force's own
`forceManyBody`, `forceLink`, and `forceCollide` go in unchanged, though d3-force is no dependency of the package.
With `dimensions: 3` it moves `z` as well, and d3-force-3d's forces go in the same way.

Each `tick()` cools **alpha**, the temperature that scales every force, applies the forces in order, then moves
each node by its velocity less friction. Alpha starts at 1 and by default falls below `alphaMin`, 0.001, in 300
ticks, where `isSettled()` turns true. A pinned axis holds still, which is how a drag holds a node under the
pointer while the rest respond, and raising `alphaTarget` keeps the layout warm meanwhile. `useSimulation`, from
`@weasel-js/simulation/react`, runs one tick a frame on `useVisibleRaf`, or steps on a clock declared with
`seekable: false` (Chapter 41), since a run cannot be unwound. It reads its nodes, forces, and cooling once, at
mount, and a running one changes through the handle it returns.

**The kit never writes to the scene for you.** A simulation holds its own node array, and what a position means is
the host's call.

### Committing one op when it settles

A host shows each tick's positions as it likes; the site's `ForceGraphDemo` writes them in `onTick(nodes)` to the
scene's overrides (Chapter 14), which are not document state. When alpha falls below `alphaMin`, `onEnd` fires
once, and the demo writes every pose in one batch, so the whole relaxation is one undo entry rather than one per
frame. A host that wants the result at once runs `createSimulation(...).tick(n)` and reads the nodes, as the
diagram package's force layout does (Chapter 47); a pose run (Chapter 42) is another way to show a producer like
this.

Stoat leaves the force layout out. It is a side example in this book because WeaselChart, the app Stoat converges
on, has none, and Stoat's boxes are placed by hand or by a lane's layout.
[Simulation](reference/08-motion/08-simulation.md) has the integrator and the hook in full.

## The example

Add chart is a command (Chapter 28), with a row in the Edit menu and in the menu on the empty canvas. From the menu
bar it adds to the page in view. From a canvas's menu it adds to the page under the point the menu opened at, which
the menu passes in the command's params as `world`, so the overview's menu adds to the page it was opened on. It is
off while that page, or the boxes layer, is locked or hidden, and `addChart` refuses the same pages itself:

```ts
--8<-- "stoat/src/steps/46-chart/commands.ts:add-chart-command"
```

| File | Change |
|---|---|
| `chart.ts` | New: a chart's data, its theme, the first chart, `addChart`, and the preset that edits charts. |
| `model.ts` | `StoatData` holds a chart's nodes. |
| `preset.ts` | Includes the chart preset; its text preset opens no chart's text. |
| `commands.ts`, `menus.ts` | Add chart, under Edit and on the empty canvas's menu. |
| `SelectionList.tsx` | A chart's row in the Boxes list is named for its title. |

Saving and exporting needed no change, since a chart is data like the rest of the document: a spec, a theme, paths,
strings, and numbers. Save (Chapter 11) and the session (Chapter 32) write it, and Open puts it back as it was, the
`NaN` of a missing value included, which plain JSON cannot hold. Export (Chapter 40) draws a chart with the
painters a canvas does, all of which `exporting.ts` already registers. An SVG holds its bars as paths and its
labels as live text, and a PDF draws its labels as images and reports their family, as it does Stoat's own.

## Testing the step

```tsx
--8<-- "stoat/src/steps/46-chart/Stoat.browser.test.tsx"
```

Add chart makes a root on the page holding the spec, with marks under it, each bar as tall as the value scale puts
its value above zero, and one undo takes them all out. Dragging a bar's top adds one Edit value entry, stores the
value `xyValueAt` reads where the drag let go, and paints the bar up to it. Every point the test presses comes from
`compileXyChart`'s own layout, never from a figure typed in.
