---
packages: [scale, plot]
---

# 10.2 Scales and charts

A **scale** maps values onto a range of drawing units and back, says which values an axis marks, and writes each
one as a label. A **chart** is a scene node: a group whose data holds a chart spec, `PlotData`, with the marks it
is drawn with as plain nodes under it. Each mark keeps the datum it stands for, so a press on a mark reaches its
value, and dragging a handle on a mark proposes a new spec that replaces the old one as one undo entry.

| Import path | What it holds | React |
|---|---|---|
| `@weasel-js/scale` | Scales, ticks, and tick labels ("Scales" and "Ticks", below) | No. No DOM and no scene either; its one dependency is `@weasel-js/geom`. |
| `@weasel-js/plot` | Marks, axes, chart specs, the chart node, editing, themes, and `PlotView` | `PlotView` is a component and `usePlotTextEdit` a hook. The rest of plot's own code uses no React, but the package imports `@weasel-js/core`'s root, which needs it. |

Neither package has a subpath. plot's peers are `@weasel-js/core`, `@weasel-js/text-tools` (whose text preset
`PlotView` mounts), and `react >=18`, none optional. Its dependencies are `@weasel-js/scale`, `@weasel-js/editing`
(the `pick` and `escape` presets `PlotView` mounts), `@weasel-js/geom`, `@weasel-js/quantity` (a pie's
percentages), `@weasel-js/registry`, `@weasel-js/text` (label measuring), and `@weasel-js/theme`.

The data a chart's marks keep is not a derived node's: the marks name no `dependsOn`, and only `replacePlotData`
rebuilds them (derived nodes are [§3.7](../03-the-scene/07-derived-nodes.md)). The painters that draw a mark's
`path`, `fill`, `stroke`, and `text` are [§4.6](../04-drawing/06-painters.md). Numbers with units are
[§2.5](../02-foundations/05-numbers-with-units.md), and binding data to nodes in general is
[§8.9](../08-motion/09-data-joins.md). Reading Mermaid charts into `PlotData`, and a chart as a page of a diagram
document, are [§9.8](../09-data-in-and-out/08-diagram-files.md). 3D hosts are [§10.1](01-3d.md); diagrams are
[§10.3](03-diagrams.md), themes in general
[§11.3](../11-app-chrome/03-themes.md), `@weasel-js/ui-canvas`'s `PlotDataPanel`
[§11.7](../11-app-chrome/07-components-bound-to-a-scene.md), and the chart app
[§16.1](../16-apps/01-in-this-repository.md).

## Scales

Every positional scale is a `Scale<T>`; the continuous ones, over numbers, are `ContinuousScale`s.

| Member | Shape | Meaning |
|---|---|---|
| `kind` | `'linear' | 'log' | 'pow' | 'warp' | 'band' | 'time'` | Which scale. `ContinuousScale` narrows it to the numeric five. |
| `range` | `readonly [number, number]` | Where the output runs, in drawing units, start to end, either way round. |
| `position(value)` | `(T) => number` | Where `value` sits along the range. A band scale answers its band's center. |
| `ticks(count?)` | `(number?) => T[]` | The values an axis marks, about `count` of them where the scale chooses. Default 5. |
| `format(value)` | `(T) => string` | `value` as an axis label reads it, among the ticks `ticks()` gives. |
| `tickFormat(count?)` | optional, `(number?) => (T) => string` | A formatter at the precision `ticks(count)` needs. A scale without one labels with `format`. |
| `domain` | `readonly [number, number]` | `ContinuousScale` only. |
| `invert(at)` | `(number) => number` | `ContinuousScale` only: the value at `at` along the range. |

`ContinuousScaleFactory` is `(opts: { domain, range }) => ContinuousScale`: `linearScale`, `logScale`, `timeScale`,
or a `powScale` with its exponent bound (`(o) => powScale({ ...o, exponent: 0.5 })`). A control that places values
along its track takes one and calls it with a range of `[0, 1]`.

| Builder | Options (default) | Returns, and what it adds | Throws |
|---|---|---|---|
| `linearScale(opts)` | `domain`, `range`, `nice?` (no widening): widen the domain to whole tick steps for about this many ticks | `LinearScale`: `tickStep(count?)`, `spacedTicks(options)` | Never |
| `logScale(opts)` | `domain` (both ends above zero), `range`, `base?` (10) | `LogScale`: `base` | A base not above zero, 1, or not finite; a domain not above zero, or not finite |
| `powScale(opts)` | `domain`, `range`, `exponent`: not zero; 0.5 is a square root | `PowScale`: `exponent`; linear in `value ** exponent` with the sign kept, so a domain may cross zero | An exponent of zero or not finite; a negative exponent over a domain reaching zero |
| `warpScale(opts)` | `domain`, `range`, `to(value)` (monotonic across the domain), `from(warped)` (its inverse) | `WarpScale`, linear in `to(value)` | Never |
| `timeScale(opts)` | `domain` in milliseconds since the epoch, `range` | `TimeScale`; ticks in UTC | Never |
| `bandScale(opts)` | `domain: string[]` (a repeated category keeps its first band), `range`, `paddingInner?` (0.2, held to 0 to 1; `NaN` takes the default), `paddingOuter?` (half of `paddingInner`, in steps; not finite takes the default) | `BandScale`: `domain`, `bandwidth`, `step`, `start(key)` (`NaN` for an unknown key), `invert(at)` (the nearest band's key, clamped; `undefined` for an empty domain) | Never |
| `ordinalScale(opts)` | `domain: string[]`, `range: T[]`, wrapping when shorter | `OrdinalScale<T>`: `map(key)`, `ticks()` (the keys a legend lists), `format(key)` | An empty range |
| `polarScale(opts)` | `center: Point`, `radius: [inner, outer]`, `domain`, `axes` (spokes, floored, at least 1), `startAngle?` (0) | `PolarScale`: `angle(i)`, `radiusAt(value)`, `point(i, value)`, `valueAt(i, at, open?)`, plus a linear scale's `tickStep`, `ticks`, `format`, and `tickFormat` | Never |
| `rampScale(opts)` | `domain`, `scale?` (`linearScale`): any `ContinuousScaleFactory`, `sample(t)`: reads the ramp at a place 0 to 1, as paint's `colorSampler(ramp)` does | `RampScale<T>`: `map(value)`, what the ramp holds there; `position(value)`, the place, where a legend puts its tick; and its scale's `domain`, `ticks(count?)`, `format(value)`, and `tickFormat(count?)` | What `scale` throws |

Rules that bite:

- **Degenerate ends.** Where the domain's ends are equal, `position` answers the middle of the range; where the
  range's ends are equal, `invert` answers the domain's first end.
- **`ordinalScale` grows.** `map(key)` on a key not in the domain appends it to `domain` and gives it the next
  value. `ordinalScale`, `polarScale`, and `rampScale` give no `Scale`, and an axis cannot be drawn from any of them.
- **Angles.** `polarScale` angles, like `arcMark`'s, are radians clockwise from twelve o'clock. `valueAt` clamps to
  the domain; with `open`, a point past the rim reads past the outer end and only the inner end clamps.
- **`rampScale` holds its ends.** A value past the domain takes the ramp's nearest end, which for 0 or less on a log
  scale is the smaller value's. `NaN` has no `position` (it answers `NaN`), and `map` gives it the ramp's start. In a domain
  of one value everything, `NaN` included, sits at the middle.
- **Log near-linear.** A log domain holding fewer than three 1s, 2s, and 5s (two powers, in another base) ticks
  and reads as a linear one.
- **Replaced format.** A built-in scale spread with a new `format` (`{ ...scale, format }`) has `tickFormat`
  label with the new one rather than the one it was built with.

## Ticks

| Name | Signature | Rules |
|---|---|---|
| `tickStep` | `(lo, hi, count = 5) => number` | The round step, 1, 2, or 5 times a power of ten, that cuts `lo` to `hi` into about `count` pieces. |
| `stepTicks` | `(lo, hi, step, limit = MAX_TICKS) => number[]` | Every multiple of `step` from `lo` to `hi`, inclusive, in the order `lo` to `hi` runs. Throws a `RangeError` for a step that is not positive and finite, or more than `limit` ticks. |
| `niceDomain` | `(domain, count = 5) => [number, number]` | `domain` widened to whole steps. Equal ends widen to include zero; `[0, 0]` becomes `[0, 1]`. |
| `decimalsOf` | `(step) => number` | Places a value on a grid of `step` needs (0.25 needs 2); 0 for a step that is not positive. |
| `formatNumber` | `(value, step) => string` | `value` written as plainly as a grid of `step` allows: no trailing zeros, no exponent above 1e-100. |
| `MAX_TICKS` | `1_000_000` | The most ticks a scale lays. |
| `LinearScale.spacedTicks` | `(SpacedTickOptions) => TickSet` | Ticks on the finest 1/2/5 step that keeps neighbors `minSpacing` range units apart, so a longer axis gets more. `inset` (default 0; negative throws a `RangeError`) drops ticks that near either end. Empty for an empty domain or range. |
| `TickSet` | `{ values, step, decimals }` | `values` ascend whichever way the domain runs; `decimals` is what every label in the column shares. |
| `formatTick` | `(value, ctx: TickFormatCtx) => string` | `value` fixed to `ctx.decimals`, with no negative zero, so a column lines up. A value or step finer than 1e-100 takes an exponent rather than reading 0. |
| `TickFormatCtx` | `{ decimals, step }` | `step` is 0 for ticks given explicitly and not evenly spaced. |
| `TickFormatter` | `(value, ctx) => string` | |
| `tickDecimals` | `(values) => number` | The most places any of `values` needs, each to a billionth of itself: for a column of ticks given rather than generated. |
| `formatInstant` | `(t, unit: TimeUnit) => string` | `t` in UTC ISO 8601 form to the precision of `unit`. Below a day, an instant at midnight reads as its date. |
| `TimeUnit` | `'millisecond' | 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year'` | |

What each scale ticks on:

| Scale | Ticks |
|---|---|
| linear, polar | Multiples of `tickStep`. |
| log | Powers of the base; with few decades in the domain, base 10 adds 2s and 5s, and with many keeps every *n*th power. Each label is as precise as its own decade. |
| pow, warp | About `count` values spaced evenly along the warped range, each moved to the nearest round value (1, 1.5, 2, 2.5, 3, 4, 5, 6, or 8 times a power of ten), whole numbers only where the domain holds one per tick. |
| time | The interval nearest a cut into `count` pieces: 1/2/5 milliseconds, whole seconds, minutes, hours, days, Mondays (ISO weeks), months, quarters, or years, in UTC, within what a `Date` holds. |
| band | Every category, in order. |

## Marks

A `PlotMark` is `{ key, pose, data }`: a key unique within its chart, a `PlotBox` in the chart's own coordinates
(`x`, `y`, `width`, `height`, and `rotation` in radians about the box's center), and `PlotMarkData`. Every builder
takes a `key`, a `color`, and an optional `datum`.

| `PlotMarkData` field | Type | Meaning |
|---|---|---|
| `plotMark` | `PlotMarkTrait`: `{ kind: MarkKind; datum?: PlotDatum; key?: string }` | `MarkKind` is `'bar' | 'span' | 'line' | 'area' | 'point' | 'arc' | 'ribbon' | 'rule' | 'text'`. `PlotDatum` is a record of strings, numbers, and booleans: a series and index, a category, a value. `key` is the mark's key within its chart, which `markSpecs` writes and a pasted copy keeps under its new id. |
| `path` | `Path` | The outline of a shape, a line, or a region. Every mark but text carries one. |
| `fill`, `stroke` | `SolidFill`, `SolidStroke` | Solid paints as the painters read them; a stroke has `width`, `dash`, `cap`, and `join`. |
| `text`, `style`, `verticalAlign` | | A text mark's string, its `fontFamily`, `fontSize`, `align`, and `fontWeight`, and `'center'`. |

| Builder | Options beyond `key`, `color`, `datum` (default) | Draws |
|---|---|---|
| `barMark` | `x`, `width` (across the category axis), `from`, `to` (along the value axis, either way round), `orient?` (`'vertical'`) | A filled rect. Horizontal swaps the axes. |
| `spanMark` | `x0`, `x1`, `y`, `height`, `opacity?` | A filled rect across x, as a task's bar. |
| `pointMark` | `x`, `y` (center), `radius?` (3) | A filled circle. |
| `lineMark` | `points` (at least one), `width?` (2), `dash?` | A round-joined, round-capped stroke. Throws on no points. |
| `ruleMark` | `from`, `to`, `width?` (1), `opacity?` (1), `dash?` | A butt-capped straight stroke: axis lines, ticks, grid lines. |
| `areaMark` | `top` (at least one), `bottom?` (the same order) or `baseline?`, `opacity?` (0.35) | The closed region between the edges. Throws on no points. |
| `arcMark` | `center`, `innerRadius` (0 for a pie slice), `outerRadius`, `startAngle`, `endAngle` (radians clockwise from twelve o'clock) | A ring slice. A full turn or more is trimmed just short of one. |
| `ribbonMark` | `from`, `to`: each `{ x, y0, y1 }`; `opacity?` (0.45) | A band curving between two spans, as a sankey flow. |
| `textMark` | `text`, `x`, `y`, `anchor?` (`'middle'`; or `'start'`, `'end'`), `baseline?` (`'middle'`; or `'top'`, `'bottom'`), `font`, `measure`, `vertical?`, `bold?` | One line, its box measured with `measure`. `vertical` turns it a quarter turn counterclockwise about the anchor. |

A path mark's pose is its path's bounding box, so the painter draws the path where it was built.
`PlotMeasure` is `(text, font: PlotFont) => { width, height }`; `textMeasure` measures through `@weasel-js/text`
from the registered face's metrics, a line 1.2 sizes tall, both rounded up.

### Axes and titles

| `AxisOptions<T>` field | Default | Meaning |
|---|---|---|
| `scale` | required | Any `Scale<T>`. Its range runs along x for top and bottom, along y otherwise. |
| `side` | required | `AxisSide`: `'top' | 'bottom' | 'left' | 'right'`. |
| `at` | required | Where the axis line stands across its scale: a y for top and bottom, an x for left and right. |
| `gridTo` | no grid | Draw a grid line at each tick from the axis across to here. |
| `title` | none | Drawn beyond the labels; on a left or right axis, turned vertical. |
| `ticks` | the scale's | The count asked of the scale. |
| `key` | `axis:<side>` | Prefix of every mark's key. |
| `theme`, `measure` | required | |

| Function | Returns |
|---|---|
| `axisTicks({ scale, ticks })` | `AxisTick<T>[]`: `{ value, position, label }` per tick, labeled by `tickFormat(ticks)` where the scale has it. What any renderer draws an axis from. |
| `axisRoom(opts)` | How far the axis reaches out from its line: a 5-unit tick, a 4-unit gap, the widest label across, and the title. |
| `axisMarks(opts)` | Every mark of one axis, in 2D, grid lines first: keys `<key>:grid:<i>`, `<key>:rule`, `<key>:tick:<i>`, `<key>:label:<i>`, `<key>:title`. |
| `chartTitle(title, width, theme, measure)` | `{ marks, top }`: one bold text mark keyed `title`, with datum `{ edit: 'title' }`, centered `CHART_PAD` (12) down, and where the chart starts below it. A missing or blank title gives no mark and `top` of `CHART_PAD`. |
| `withTitle(data, text)` | `data` with its title set to `text` trimmed; empty removes it; `data` itself when nothing changes. Only takes a spec whose `title` is optional. |

## A chart is a node

| Name | Signature or shape | What it is |
|---|---|---|
| `plotSpecs` | `(data, opts: PlotSpecsOptions) => PlotSpec[]` | The nodes a chart is: a `'group'` root filling `opts.box`, data `{ plot: { data, theme } }`, then a `'mark'` node per mark under it, in drawing order and the root's frame. |
| `PlotSpecsOptions` | `box` required, in `parent`'s frame when one is given; `parent` (none: the chart is a top-level root); `id` (`'plot'`), `layer` (`'main'`), `theme` (`PLOT_THEME`), `measure` (`textMeasure`) | |
| `PlotSpec<TLayer>` | `AddNodeSpec<PlotSceneData, TLayer, RectPose>` | The scene is one of rect poses. |
| `PlotRootTrait`, `PlotRootData` | `{ data: PlotData; theme: PlotTheme }`, `{ plot: PlotRootTrait }` | What a root keeps: the spec and the theme its marks were drawn in. |
| `PlotSceneData` | `PlotRootData | PlotMarkData` | |
| `markSpecs` | `(rootId, layer, marks) => PlotSpec[]` | Marks as children of `rootId`. |
| `plotMarkId` | `(rootId, key) => string` | `<rootId>/<key>`, a mark node's id. |
| `plotRootOf`, `plotMarkOf` | `(node) => PlotRootTrait | null`, `(node) => PlotMarkTrait | null` | The trait, or `null` for any other node. |
| `plotRootContaining` | `(scene, id) => NodeId | null` | The root `id` is or is a mark of. |
| `plotRootsIn` | `(scene) => NodeId[]` | Every root, in render order. |

The root's rect pose sets the box its marks are compiled into: its own width and height, unrotated. A root may hold
children that are not marks; a rebuild keeps them.

## Chart specs

`PlotData` is the union of the specs below, told apart by `kind`; `PlotKind` is `PlotData['kind']`. Every spec has
an optional `title`, drawn by `chartTitle` and editable in place. `compilePlot(data, size, theme, measure)` lays a
spec out in a box of `size` and returns its marks in drawing order, through the kind's `PlotCompiler`; it throws on
a kind it does not know. Each kind's own compiler returns `{ marks, layout }`.

| `kind` | Spec | Fields | Laid out with | Compiler, layout | Edits |
|---|---|---|---|---|---|
| `xychart` | `XyChartData` | `orientation?` (`'vertical'`), `x?`: `XyBandAxis` (`categories`) or `XyRangeAxis` (`min`, `max`), absent bands numbered from 1; `y?`: `XyValueAxis` (`min?`, `max?`; a missing end fits the values, zero included); `series`: `XySeries` (`kind: 'bar' | 'line'`, `name?`, `values`) | `linearScale` values; `bandScale` categories (inner padding 0.2) or `linearScale` over a range axis; `axisMarks` | `compileXyChart`, `XyLayout` | Drag a bar's end or a line's point |
| `gantt` | `GanttData` | `dateFormat?` (`'YYYY-MM-DD'`, Day.js tokens), `axisFormat?` (strftime), `excludes?`, `todayMarker?` (`'off'` hides it), `sections` (`GanttSection`: `name?`, `tasks`) of `GanttTask` (`name`, `id?`, `tags?`, `start: GanttStart`, `end: GanttEnd`) | `timeScale`, its format replaced by `axisFormat` | `compileGantt`, `GanttLayout` | Drag a task to move its start, or its end to change its length; text |
| `timeline` | `TimelineData` | `sections` (`TimelineSection`: `name?`, `periods`) of `TimelinePeriod` (`label`, `events`) | Columns | `compileTimeline`, `TimelineLayout` | Drag a period's label to reorder; text |
| `pie` | `PieData` | `showData?`, `slices`: `PieSlice` (`label`, `value`) clockwise from twelve o'clock | `arcMark`s and a legend | `compilePie`, `PieLayout` | Labels and values, typed |
| `quadrant` | `QuadrantData` | `x?`, `y?` (`low`, `high` labels), `quadrants?` (top right, top left, bottom left, bottom right), `points` (`name`, `x`, `y` from 0 to 1, `className?`, `style?`), `classes?`, `classOrder?` | The unit square, y up | `compileQuadrant`, `QuadrantLayout` | Drag a point; text |
| `journey` | `JourneyData` | `sections` (`JourneySection`: `name?`, `tasks`) of `JourneyTask` (`name`, `score` 1 to 5, `actors`) | `bandScale` steps, `linearScale` score, `ordinalScale` actors | `compileJourney`, `JourneyLayout` | Drag a score; text |
| `gitgraph` | `GitGraphData` | `orientation?` (`'LR'`; `'TB'`, `'BT'`), `mainBranch?` (`'main'`), `commands`: `GitCommand` (`commit`, `branch`, `checkout`, `merge`, `cherry-pick`) | `replayGitGraph`, a lane per branch | `compileGitGraph`, `GitGraphLayout` | Tags; title |
| `sankey` | `SankeyData` | `links`: `SankeyLink` (`source`, `target`, `value`) | `sankeyLayout(data, box)`: columns by depth, heights by flow | `compileSankey`, `SankeyLayout` | A flow's value; node names |
| `packet` | `PacketData` | `bitsPerRow?` (32), `fields`: `PacketField` (`start`, `end` inclusive, `label`, `relative?`) | `bandScale` over a row's bits | `compilePacket`, `PacketLayout` | Labels |
| `radar` | `RadarData` | `axes` (`id`, `label?`), `curves` (`id`, `label?`, `values` in axis order), `min?` (0), `max?` (the largest value), `graticule?` (`'circle'`), `ticks?` (5 rings, held to 1 to 20), `showLegend?` (true) | `polarScale` | `compileRadar`, `RadarLayout` | Drag a point along its axis; labels |

Kind helpers exported beside them: `xyLength`, `xyRows`, `xyValueDomain`, `xyScales(data, valueRange,
categoryRange)` (`XyScales`), and `xyValueAt(value, along, held?)`, which rounds to a tenth of the tick step and
holds inside the ends the axis sets; `scheduleGantt(data, today = Date.now())` (`GanttSchedule`: each task's
`GanttSpan` and the `domain` they cover), `GANTT_DATE_FORMAT`, `parseGanttDate(text, format)` (`null` when it does
not read), and `formatGanttDate`; `replayGitGraph(data)` (`GitHistory` of `GitCommit` and `GitBranch`);
`sankeyLayout` (`SankeyNodeBox`, `SankeyRibbon`).

## Compiling and replacing

`replacePlotData(scene, rootId, data, opts?)` replaces the root's spec and rebuilds its marks in one `batch`, so
one undo entry. It throws when `rootId` is not a plot root. The new marks take the old ones' place among the root's
other children, below them all when there were none. A new mark is hidden, locked, or passed over by picking when the
mark it replaces, the one with its key, was.

| `ReplacePlotOptions` field | Default |
|---|---|
| `label` | `'Edit chart'` |
| `theme` | The one the root keeps; given, the root keeps it from then on. |
| `measure` | `textMeasure` |

Pass the `measure` the chart was compiled with, or labels are measured differently from the first compile.

## Edits as data

Every edit is pure: spec in, spec out. Each returns the spec itself when nothing changes, and throws on an index the
spec does not hold.

| Family | Names |
|---|---|
| Values a drag or text edit sets | `setXyValue`, `setGanttStartDay`, `setGanttEndDay`, `setGanttSectionName`, `setGanttTaskName`, `moveTimelinePeriod`, `setTimelineEvent`, `setTimelinePeriodLabel`, `setTimelineSectionName`, `setPieLabel`, `setPieValue`, `setQuadrantAxisLabel`, `setQuadrantLabel`, `setQuadrantPointAt`, `setQuadrantPointName`, `setJourneyScore`, `setJourneySectionName`, `setJourneyTaskName`, `setGitTag`, `renameSankeyNode`, `setSankeyValue`, `setPacketLabel`, `setRadarAxisLabel`, `setRadarCurveLabel`, `setRadarValue` |
| Inserting, removing, and reordering | `insert…`, `remove…`, and `move…` per collection, such as `insertPieSlice`, `removeGanttTask`, `moveRadarAxis`, `insertGitCommand`, `removeSankeyNode`, `movePacketField` |
| Fields a drag cannot reach | `setXyOrientation`, `setGanttSetting`, `setGanttExcludes`, `setPieShowData`, `setGitMainBranch`, `setPacketBitsPerRow`, `setRadarOption`, and the rest of each kind's `structure.ts` |
| Gantt text | `formatGanttStart`, `formatGanttEnd`, `parseGanttStart`, `parseGanttEnd`: a start or end as Mermaid writes it |

`plotSchemaOf(data)` describes any kind as a `PlotSchema`: `fields` (`PlotField`, one value per chart) and
`tables` (`PlotTable`, rows of `PlotColumn`s, some holding nested tables under each row, addressed by a
`PlotScope` of row indices, outermost first). Every `get` and `set` goes through the edits above, so a host builds
a form or a grid knowing no kind. `PlotValueType` is `string`, `number` (`min`, `max`, `step`), `boolean`, `enum`
(`options`), or `color`. A table's missing `insert`, `remove`, or `move` is one the collection does not allow.
`plotTablesIn(schema, data)` lists every table with the scope of each place it appears. It throws on a kind with no
schema. `@weasel-js/ui-canvas`'s `PlotDataPanel` is that form.

## Editing by dragging marks

`createPlotEditingContribution({ scene, ...PlotDragOptions })` returns a `SurfaceContribution` (id
`'weasel-plot-editing'`) to pass as `ambient`. It carries the handle layer, claims it, and binds four gestures on a
handle ([§5.13](../05-input/13-contributions.md)):

| Gesture on a handle | Action | Effect |
|---|---|---|
| `drag` | `plot.editValue` (`EDIT_PLOT_VALUE_ACTION_ID`, or `opts.id`) | Edits the value behind the handle. |
| `pointerDown`, `click` | `plot.grabHandle` (`GRAB_PLOT_HANDLE_ACTION_ID`) | Absorbs the press, so it reaches neither the marquee nor pan. |
| `doubleClick` | `plot.editTextAt` (`EDIT_PLOT_TEXT_AT_ACTION_ID`) | Opens the chart text under the point, such as a task name inside its bar. Requires the `textEdit` dep. |

`createPlotDragAction(opts)` builds `plot.editValue` alone: an ongoing action, requiring `scene`, in `normal` mode.

| `PlotDragOptions` field | Default | Meaning |
|---|---|---|
| `id` | `'plot.editValue'` | |
| `measure` | `textMeasure` | The one the chart was compiled with. |
| `commit` | `commitPlotToScene`: `replacePlotData` labeled `'Edit value'` | Hears `PlotEdit` (`{ rootId, data }`) and the end's `InvocationCtx`. |
| `toPlot`, `fromPlot` | The root's world box frame: its corner, rotation, and transform | `PlotFrame`: world to the plot's coordinates, and back. |

During a drag the action previews every mark the proposed spec redraws; marks the proposal no longer draws are
shown with their trait and nothing to paint. It commits nothing for a still click, for a drag whose root was given
a new spec by the host after the press, or for a proposal equal to the spec.

Each kind's `PlotEditor` (`plotEditorOf(data)`, or `null`) answers `handle(data, mark)`, the `PlotHandle`s on a
mark (`at`, `cursor` of `'ns-resize'`, `'ew-resize'`, or `'move'`, `part?`, and `box?` to take a press anywhere in a
box), `drag(...)`, which returns the spec for a pointer position, and `text?(data, datum, text)`. `handlesOf`
turns a handle result into an array.

The handle layer is `createPlotHandleLayer(scene, frame?)`, id `PLOT_HANDLE_LAYER_ID` (`'plot-handles'`); a press
on it reports affordance kind `PLOT_HANDLE_AFFORDANCE_KIND` with a `PlotHandleScratch` payload (`rootId`, `markId`,
`at` in world coordinates, `part?`), read back by `plotHandleScratchOf`. A point handle takes a press within 6 px
on screen and wins over a box handle it overlaps. Locked and hidden roots and marks get no handles.
`plotHandles(scene, frame?)` lists them in world coordinates, `createPlotFrame` fills a partial `PlotFrame`, and
`plotOrigin(scene, rootId)` is a root's corner in the world.

### Text edits folded into the spec

A text mark whose datum names an `edit` (`'title'`, `'label'`, `'section'`, `'value'`, and so on) is the spec's text.

| Name | What it does |
|---|---|
| `plotTextDatumOf(node)` | That datum, or `null`. |
| `isPlotText(data)` | Whether `data` is text data with such a datum. |
| `foldPlotText(scene, textId, wrote, commit)` | Undoes the text edit just written, drops its redo, and hands `commit` the spec with the new text, labeled `'Edit text'`. `wrote` is `onEnd`'s second argument, and `false` does nothing; text that changes nothing in the spec or does not read (a value that is not a number) is undone with nothing committed. |
| `usePlotTextEdit(scene, commit)` | The `<SceneCanvas textEditor>` options: `isText` is `isPlotText`, and `onEnd` calls `foldPlotText`. |

## `PlotView` { .react }

`PlotView` is one chart on a canvas of its own, inside its own `WeaselProvider`, with all of the above wired.

| Prop | Default | Meaning |
|---|---|---|
| `data` | `data` or `scene` | The chart. A new value redraws it with no undo entry; the history is the view's own and goes with it. |
| `scene` | `data` or `scene` | A host's chart scene, from `createPlotScene(data, opts?)`. Its spec is the chart, and its history holds the view's edits and the host's own `replacePlotData` commits, kept while the view unmounts. |
| `onChange` | none | Hears the spec each drag, text edit, undo, and redo leaves. |
| `width`, `height` | fill | The canvas, and the chart's box. An axis left out fills the parent and lays the chart out at the measured size, which is drawn once there is one. |
| `theme` | `PLOT_THEME` | |
| `measure` | `textMeasure` | |
| `background` | none | The canvas's background paint. |
| `className`, `aria-label` | none | |

Its features are `pick`, `escape`, and the text preset only: delete, nudge, group, and paste would change nodes the
spec owns. A chart that draws as a summary shown whole (`plotSummarizes`) adds core's `view` preset, so zooming in
brings its marks and their drag handles back; the zoom stops at the whole chart, panning stays inside it, and Cmd+0
returns to it. An undo or redo that brings back marks drawn for an older size, theme, or measure redraws them, and so
does a view mounted again on a `scene` whose marks were drawn for another. Text
paints only in a registered font family, so register the theme's (`registerCanvasFont`).

## Themes

| Name | Shape | Rules |
|---|---|---|
| `PlotTheme` | `{ text, axis, grid, series, font }` | Plain strings, so a scene can keep it. `series` is never empty. |
| `PlotFont` | `{ fontFamily, fontSize, fontWeight? }` | `fontWeight` defaults to 400. |
| `plotThemeFrom(resolved, font = PLOT_FONT)` | `PlotTheme` | From a resolved `@weasel-js/theme` theme: text `--wzl-fg`, axis `--wzl-border-strong`, grid `--wzl-border`, series the `--wzl-swatch-*` swatches from sky through red. A missing token reads `#888888`. |
| `PLOT_FONT` | `{ fontFamily: 'sans-serif', fontSize: 12 }` | |
| `PLOT_THEME` | `PlotTheme` | The weasel theme's dark mode. |
| `seriesColor(theme, i)` | `string` | The `i`th series color, wrapping. |

A root keeps the theme its marks were drawn in; recoloring a chart is `replacePlotData` with `theme`.

## Scales and marks in 3D

Where the seam is kept:

- A scale answers a position as one number along its range, and `axisTicks` returns ticks as values, positions,
  and labels for a renderer to lay in whatever space it puts the range.
- `PlotFrame` lets a host whose chart lies elsewhere, such as on a plane in a 3D scene, cast the pointer into the
  chart's coordinates in `toPlot` and project handles back out in `fromPlot`.

Where it is not: `polarScale` takes and returns `Point`s (`{ x, y }`); `axisMarks` and every mark builder produce
2D paths in a `PlotBox`; `PlotCompiler` lays out in `{ width, height }`; and `plotSpecs` emits rect poses, so the
chart node lives in a 2D scene.

## Who calls it

`apps/chart/src/ChartWorkspace.tsx` passes `createPlotEditingContribution({ scene })` first in `ambient`, so a plot
handle wins over a diagram handle beside it, and folds chart text in its text editor's `onEnd` with `foldPlotText`
and `replacePlotData`. `apps/chart/src/theme/applyChartTheme.ts` recolors every root from `plotRootsIn` with
`replacePlotData` inside one batch. `apps/chart/src/PlotDataSection.tsx` shows `PlotDataPanel` for the chart
`plotRootContaining` finds.

## Read from

`packages/scale/package.json`, `README.md`, and `src/` (`index.ts`, `types.ts`, `linear.ts`, `log.ts`, `warp.ts`,
`time.ts`, `band.ts`, `ordinal.ts`, `polar.ts`, `tickFormat.ts`, `replacedFormat.ts`); `packages/plot/package.json`,
`README.md`, and `src/` (`index.ts`, `marks/types.ts`, `marks/stoat.ts`, `marks/paths.ts`, `marks/text.ts`, the
header of `marks/clip.ts`, `axes.ts`, `legendGrid.ts`, `chartTitle.ts`, `measure.ts`, `theme.ts`, `plotData.ts`,
`plotScene.ts`, `PlotView.tsx`, `plotViewSync.ts`, `editing/createPlotEditingContribution.ts`,
`editing/dragAction.ts`, `editing/editors.ts`, `editing/handleLayer.ts`, `editing/textEdit.ts`,
`editing/lists.ts`, `editing/schemaTypes.ts`, `editing/schemas.ts`, each kind's `types.ts`, the headers and
layout types of each kind's `compile.ts` and `editor.ts`, the exports of each `edit.ts`, `xychart/compile.ts`,
`gantt/axis.ts`, `gantt/schedule.ts`, `gantt/dates.ts`, `gitgraph/replay.ts`, and `sankey/layout.ts`);
`packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx`; and `apps/chart/src/ChartWorkspace.tsx`,
`theme/applyChartTheme.ts`, and `PlotDataSection.tsx` (2026-12-13).

Not yet covered here, and still to be read from the source: each kind's layout rules in full (gantt scheduling,
working days, and the today marker; gitgraph replay and lanes; sankey column ordering; packet rows; quadrant classes),
each kind's `structure.ts` and `schema.ts` edit by edit, the compile-time clipping in `marks/clip.ts`, and the
legend grid in `legendGrid.ts`.
