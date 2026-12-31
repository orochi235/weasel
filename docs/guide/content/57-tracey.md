# 57. tracey: a player with nothing to install

lbx-editor and the labs before it run weasel in the page. tracey uses weasel's geometry too, and the page it plays in
has none of it.

tracey turns an SVG into an animation that draws its outlines on. Pens move along each path at a pace set by distance,
and the result plays in a page through a runtime with no dependencies, through a blits patch, or as a file that
animates itself. weasel measures the paths, and does so before anything plays. That one decision, to finish the work
that needs an engine before run time, shapes the rest: what the baked file holds, what each output may import, and how
far the composer and player split of [Chapter 51](51-composer-and-player.md) can go.

The chapter reads tracey at 4e3e573 (2026-12-25), a repository of its own on weasel 2.1.0. Modules and functions are
named in prose, not quoted, and each claim is from the source unless it cites the app's README or its to-do list.

Its parts, and the chapters that taught what each is built on:

| Part | Where | Built on | Chapter |
|---|---|---|---|
| The bake | `src/bake/bake.ts`, `scripts/tracey.ts` | `parseSvg`, and geom's `pathLengthTable`, `lengthAtCurve`, `pointAtLength`, `pathToD`, `boundsOfPath`, and `rotatePathAbout` | [24](24-paths.md), [27](27-clipboard-drop-and-paste.md) |
| The baked outline | `src/runtime/outline.ts` | Nothing of the engine's: a JSON format of the app's own | [11](11-saving-and-loading.md), by contrast |
| Scheduling | `timeline.ts`, `pens.ts`, `route.ts`, `routeTimeline.ts` in `src/runtime/` | Nothing of the engine's: arc lengths read from the bake | |
| The runtime player | `player.ts`, `svg.ts` | `requestAnimationFrame` and SVG dashes, not `useVisibleRaf` | [4](04-painting.md) |
| The blits output | `src/blits/trace.ts` | blits' `kit`, `patch`, and `mix`, used directly | [41](41-time-and-the-animator.md) |
| The file outputs | `src/compile/clip.ts` | An animator `Clip` over SVG nodes, written by weasel's CSS, SMIL, and Lottie writers | [43](43-clips-rigs-and-skins.md) |
| The lab | `src/lab/` | `<Lab>`, `defineInstrument`, labkit's canvas layers and clock, `f.schema`, `TrialTransport` | [20](20-schemas-and-stores.md), [33](33-instruments-and-trials.md) |
| The runtime's boundary | `test/runtime-deps.test.ts` | A test of the app's own | [51](51-composer-and-player.md) |

[Outside it](reference/16-apps/02-outside-it.md#tracey) says more of the manifest and the entries.

What it leaves out says as much. There is no scene anywhere in tracey, not even in the lab, which draws on labkit's
own canvas layers rather than a `<SceneCanvas>`. Nothing plays through weasel's renderer or its animator: the browser
draws the SVG, and a dash does the drawing on.

## Build time and run time

**The cut falls at measurement.** tracey's rule for timing is that time follows distance along a path, never vertex
count. A pen needs to know how long each stretch of outline is and where it stands after a given distance, and
for a Bézier curve both are arc-length questions, which weasel's geometry answers
([Measuring](reference/02-foundations/01-geometry.md#measuring)). tracey asks them once, when it bakes, and writes the
answers down, so that what plays reads numbers and never measures.

`bakeSvg(svg)` reads the file with `parseSvg` ([Chapter 27](27-clipboard-drop-and-paste.md)), which lowers shape
elements to paths and multiplies group transforms into the geometry
([`parseSvg`](reference/09-data-in-and-out/03-svg.md#parsesvg)). Only path nodes are baked, in document order, so text
and images are left behind. `bakePath` then takes one `pathLengthTable` per path ([Chapter 24](24-paths.md)) and walks
each subpath edge by edge:

- An edge's exact length is `lengthAtCurve` at its end less `lengthAtCurve` at its start.
- A cubic's control points are copied. A quadratic is raised to the cubic that draws the same curve, so the runtime
  meets one kind of curve.
- A curve also gets points at equal steps of arc length, from `pointAtLength`, about half an SVG unit apart and between 2 and 16 steps per curve.

What the bake writes:

| Type | Field | Holds |
|---|---|---|
| `BakedOutline` | `paths` | One `BakedPath` per drawn element, in document order |
| `BakedPath` | `d` | The path data with its transforms applied, for filling the shape |
| | `contours` | Its subpaths, each a `BakedContour` of `closed` and `edges` |
| | `filled` | Whether the SVG fills it; line art that is only stroked is never filled |
| `BakedEdge` | `from`, `to` | The end points |
| | `c1`, `c2` | The control points; none for a straight edge |
| | `length` | The exact arc length |
| | `samples` | For a curve, the points at equal steps of arc length, both ends included |

**The format belongs to the player.** These types are declared in `src/runtime/outline.ts`, and the bake imports them
from there. The dependency points one way: the bake writes the player's format, and the player knows nothing of the
bake.

**The runtime reads the measurements, and never measures.** `pointAlong` finds the point a distance along a shape by
interpolating between two samples, which holds because the samples are equally spaced in arc length. And `svgOf`, which
writes the markup the player draws on, sets each pen's path's `pathLength` attribute to the baked length, so the
browser scales its own measure of the path to the bake's, and a dash measured in baked units lands where the bake put
it.

**Where the bake runs.** The CLI, `scripts/tracey.ts`, runs it under jsdom: it sets `DOMParser` from a `JSDOM`
window, since `parseSvg` needs one. `tracey bake` prints the outline as JSON, while `tracey css`, `smil`, and `lottie`
bake, schedule, and write a finished file in one run. The lab bakes its specimen SVGs when it loads, in the browser.
Run time is any page that imports `tracey`, or shows a file that was written.

```mermaid
flowchart LR
  subgraph build["Needs weasel"]
    svg["an SVG file"] --> bake["bakeSvg<br/>parseSvg, geom"]
    compile["compile<br/>tracey/compile"]
  end
  subgraph run["Needs no weasel"]
    outline["BakedOutline<br/>JSON"]
    outline --> timeline["timelineFor or routeTimelineFor<br/>shapes in mark units"]
    timeline --> trace["traceOf or routeTraceOf<br/>pens in ms"]
    trace --> play["play<br/>tracey"]
    timeline --> mix["createTraceMix<br/>tracey/blits"]
    file["CSS or SMIL SVG,<br/>or Lottie JSON"]
  end
  bake --> outline
  trace --> compile
  compile --> file
```

**The line is held by a test.** `test/runtime-deps.test.ts` reads every source file in `src/runtime/` and fails on any
import that does not start with `./`, so the runtime can reach neither weasel nor blits. The same file checks the other
entries from the opposite side: whatever package `tracey/bake`, `tracey/blits`, or `tracey/compile` imports must be in
the manifest as an optional peer.

## Three outputs from one trace

An animation of pens has to be decided once and played in places that share nothing. So the schedule is worked out
apart from any output, and each output reads it in the form it needs.

**One schedule, in two forms.** `lettersOf(outline, order, joined)` groups the contours into letters: each path is a
letter, the paths in a `joined` group make one, and `order` keeps the file's order or sorts left to right.
`timelineFor(letters, spec)` places every contour in time as a `Timed` shape whose strokes are each one pen's pass
over part of the outline. Its times are in **mark units**: a pen moves one unit of outline per unit of time unless its
letter is stretched. The `TraceSpec` says how:

| Field | Lab label | Says |
|---|---|---|
| `shapes` | Shapes in a letter | Whether a letter's contours draw in sequence, staggered, or all at once |
| `stagger` | Stagger | When staggered, how far through one shape the next starts |
| `matched` | End together | Whether shapes that overlap in time are stretched to end together |
| `flex` | Keep the same | What a longer letter gets: more time, more speed, or more pens |
| `pens` | Pens | How many pens draw each letter at once |
| `direction` | Direction | Which way pens go round a closed shape: as the file draws it, clockwise, or counterclockwise |

A second scheduler draws an icon by one route instead of by letters. `routeFor(contours)` finds an order that
visits every contour once, taking the nearest each time and then turning stretches of the order round wherever that
shortens the jumps, and `routeTimelineFor` places it with a `RouteSpec` of pens and a jump, which says whether the
move between contours takes time and whether it draws. Either way, `traceOf` or `routeTraceOf` turns the result
into a `Trace` in milliseconds: each contour's path data and length, and a list of `Pen`s, each drawing a contour
from `a` to `b` between `start` and `end`. A pen with `b` below `a` runs backward.

So the two forms are `Timed` shapes, in mark units and still holding their edges, and a `Trace`, in milliseconds and
holding path data. The outputs divide along that line:

| | `play` (`tracey`) | `createTraceMix` (`tracey/blits`) | `compile` (`tracey/compile`) |
|---|---|---|---|
| Reads | A `BakedOutline`, a `Trace`, a `TraceStyle`, an ease | The timeline's length and the pass's duration; `Timed` shapes as subjects | The same as `play`, with the ease as a clip key's |
| What moves the dash | A script, each animation frame | Nothing: it answers how far each shape is, and the reader draws | The file: CSS keyframes, SMIL elements, or a Lottie player |
| Control | `seek`, `play`, and `stop` | blits' own: cue, project at any time | None: it loops |
| Reduced motion | Not handled | The reader's to handle | The CSS file shows the finished outline |
| Needs where it plays | A DOM | `@msb235/blits` | Nothing; for Lottie, its player |
| Needs where it is made | Nothing | Nothing | weasel's `svg`, `lottie`, `animator`, and `geom` |

**Its own runtime.** `play(host, outline, trace, style, ease)` writes `svgOf`'s markup into `host` and on each frame
sets every pen's visibility and its dash. `drawnAt(pen, ms, ease)` says how much of its stretch the pen has drawn, and
`dashOf` turns that into one dash from `a`, followed by a gap longer than the contour so the pattern never repeats onto
it.

The loop is a bare `requestAnimationFrame`. [Chapter 4](04-painting.md) runs every weasel frame loop behind
`useVisibleRaf`, but that needs React, and the runtime may not import it. The player needs less of what that gate
gives. Each frame takes its time as the clock's distance from `play`'s start, wrapped into the pass, rather than adding
up frame steps, so a long gap between frames lands on the right point of the pass instead of arriving as one long
frame. What it lacks is the pause when nobody can see it: the loop runs until `stop` is called.

**A blits patch.** `TRACE_KIT` is a blits kit with one channel, `into`, combined by `sum()`. `tracePatch(length,
duration)` is a patch over `Timed` shapes that, at each phase of the pass, writes for every shape how far into its own
time it is: the phase times the timeline's length, less the shape's start, negative before it starts.
`createTraceMix` cues that patch looping from time 0. The lab reads it with `mix.project(elapsed)`, then `probe(shape)`
for each shape's `into`, and hands that to `drawnOf` and `pensAt` to draw. [Chapter 41](41-time-and-the-animator.md)
found blits under weasel's animator; tracey, like [agnew](55-agnew.md), uses it directly.

**A file, written by weasel.** The third output runs none of tracey's code when it plays, so nothing stops the
engine from making it. `sceneOf` turns a trace into weasel's SVG nodes: the background, the filled shapes, and one
stroked path per pen. `clipOf` turns it into a `Clip` ([Chapter 43](43-clips-rigs-and-skins.md)) with two tracks
per pen, the start and the end of that path's trim, eased by the same curve the player would use. A pen that runs
forward moves the trim's end, and one that runs backward moves its start, since a trim's start never passes its
end. `compile(format, …)` hands both to one of weasel's writers
([Motion from files](reference/08-motion/11-motion-from-files.md)): `serializeCssAnimatedSvg` for an SVG that plays
by keyframes, `serializeSmilAnimatedSvg` for one that plays by SMIL, or `writeLottie` for a Lottie player. One
description of the motion gives all three files, and what a format cannot carry comes back as a warning, which the
lab shows as a toast.

**What the engine would have done.** The book's way to draw a path on is a scene. The SVG comes in through
`parseSvg` and `svgNodesToKitDrafts` ([Chapter 27](27-clipboard-drop-and-paste.md)), the animator trims each stroke
([The animator](reference/08-motion/02-the-animator.md)), weasel's renderer paints them
([Chapter 39](39-the-renderer.md)), and a clip cues the trims. Every one of those pieces is core or needs it, and
the renderer needs WebGL 2. tracey keeps the trim and the clip for its files, where weasel runs once and is gone.
For its player it hands the trim to the browser: a dash over a path whose `pathLength` is the bake's.

## The split from Chapter 51, taken to its end

[Chapter 51](51-composer-and-player.md) cut the packages on one rule: playing, rendering, or loading a document never
pulls in authoring. tracey's rule is stricter: playing never pulls in weasel at all. Set beside Chapter 51's viewer:

| | Stoat's viewer (Chapter 51) | tracey's player |
|---|---|---|
| What it loads | The composer's own saved document, a scene-document envelope | A `BakedOutline` the bake wrote, never the SVG it came from |
| Who reads the source format | The player, with `decodeSceneDocument` and `loadScene` | The build, with `parseSvg`; never the player |
| What draws | weasel's renderer, through `<SceneCanvas>` | The browser's SVG renderer |
| What moves it | Nothing: the viewer shows a still document | A frame loop of its own, CSS keyframes, or a blits mix |
| The engine it installs | core, the theme, the UI kit, and text-tools, which brings editing | None |
| How its line is held | `check:treeshake` and `check:react-free`, across the repository | `test/runtime-deps.test.ts`, over `src/runtime/` |

**Loading crosses the line too.** Chapter 51's viewer reads the file the composer saved, in the composer's format,
and builds a scene from it. tracey moves reading the source to the build, and gives the player a document already
in the form playing needs. The cost is that the player cannot open an SVG it was not built with: a new drawing
means a new bake, with weasel and a `DOMParser` on hand.

**The composer is a lab.** One instrument, `Outline` ([Chapter 33](33-instruments-and-trials.md)), draws on labkit's
canvas: an `outline` layer marked `timed`, so it redraws as the trial's clock moves, and a `route` layer. Its config is
an `f.schema` ([Chapter 20](20-schemas-and-stores.md)) whose keys are `TraceSpec`'s, so `timelineFor(letters, config)`
takes the trial's config as the spec, and the composer's levers are the player's inputs, by name. The route a person
settles on is the trial's state, so undo covers it, and its handles write through Chapter 33's `draftState` as they
move. A route is the one thing only the lab writes: the CLI has no route option, so a route reaches a player through
the lab's Export menu.

The lab does not draw its preview with any output. Its `outline` layer paints a 2D canvas from the `Timed` shapes and
the blits mix, with debug marks no output has, while Export goes through `compile`. So what the lab shows and what it
exports can drift. The to-do list names the gap ("One preview path"), and its proposed fix keeps the canvas for the
marks and draws the trace itself through the runtime's own functions.

**Where its weasel goes.** The manifest has no `dependencies`. The weasel packages that `tracey/bake` and
`tracey/compile` import, and blits, are optional peers, and npm installs no optional peer by itself, so an app adds
only the ones its imports need, and an app that only plays adds none. The rest of weasel is a `devDependency`, for the
lab. That is what [Shapes of app](reference/16-apps/03-shapes-of-app.md#player) means by all of weasel running at build
time only.

**What is not yet true.** The package is `private` at `0.0.0`, its `exports` point at TypeScript source, and a build
that emits JavaScript and types is still on the to-do list. So "nothing to install" describes the import graph of
`tracey` at this revision; no published package carries it yet.
