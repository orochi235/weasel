# 58. skulkr's dashboard: live data with no document

skulkr finds bugs in a git repository with AI reviewers that can't see each other's work, and estimates how many are left
from how much their findings overlap. The work goes on for hours in processes of its own, and the dashboard is the page
that shows it: a treemap of the code's areas shaded by what is estimated left, a card for each run under way, the queues of
work to come, and every defect found.

An editor's scene holds a person's work. Here the work is a server's, and the page only watches it. Three
decisions follow from that: the scene is a view of the server's data and never a document, each setting is kept by
whoever owns it, and the page stays quiet while data keeps arriving.

The chapter reads skulkr at 0c8fb52 (2026-12-30), and only its `dashboard/` package, on weasel 2.1.0. Modules and functions
are named in prose, not quoted, and each claim is from the source unless it cites the app's README. The package's parts,
and the chapters that taught what each is built on:

| Part | Where | Built on | Chapter |
|---|---|---|---|
| Entry | `main.tsx`, `colorMode.tsx` | `IconRegistryProvider`, `ThemeProvider` with `defineTheme`, `WeaselProvider`; a color mode kept per viewer | [9](09-actions.md), [31](31-themes-icons-and-cursors.md) |
| Frame | `Shell.tsx`, `Pages.tsx`, `pageView.tsx` | A header and a body of its own; the URL hash names the page, and ui's `SegmentedBar` switches it | [30](30-the-ui-kit.md) |
| Data | `dataSource.ts`, `live.ts`, `map/useSkulkrMap.ts`, `saturation/useSaturation.ts` | `fetch`, a `WebSocket`, and registry's `after` between asks | |
| The map | `mapScene.ts`, `mapPainter.ts`, `mapLayout.ts`, and `Treemap.tsx` in `map/` | `createScene` with two system layers, a registered painter, untracked writes, and a `SceneCanvas` with the `pick` preset | [2](02-a-scene-and-a-canvas.md), [4](04-painting.md), [5](05-the-scene-tree.md), [6](06-ops.md), [17](17-presets-and-contributions.md) |
| Picking | `saturation/SaturationMap.tsx`, `areaSelection.tsx`, `useQueueSelection.ts` | `useSelection` on the map; `select` and `intentOf` for the queues' rows | [8](08-selection-and-groups.md), [18](18-picking-affordances-and-cursors.md) |
| Charts | `saturation/DelveChart.tsx`, `saturation/GateChart.tsx`, `dredge/`, `overview/` | SVG of its own | [46](46-scales-charts-and-simulations.md), by contrast |
| Running times | `liveTime.ts` | clock's `Reading`, ui's `LiveQuantity`, quantity's displays | [41](41-time-and-the-animator.md) |
| Settings | `prefs/` | A prefs schema, `usePrefsStore` over a storage adapter of its own, `PrefsDialog` | [20](20-schemas-and-stores.md), [21](21-one-schema-every-surface.md) |
| Panes | `saturation/SaturationPage.tsx` | `ResizeHandle`, `Tree`, `DataGrid`, `ItemList`, `Tooltip`, `Popover` | [30](30-the-ui-kit.md) |

What it leaves out shapes it as much. There is no frame from the engine, neither `EditorShell`
([Chapter 32](32-the-editor-frame.md)) nor labkit ([Chapter 33](33-instruments-and-trials.md)), and no `useScene`, no
history, and no saving. Its few page-wide keys, such as F2 for the loupe, are `keydown` listeners, not bindings
([Chapter 15](15-keys-scopes-and-keymaps.md)). [Shapes of app](reference/16-apps/03-shapes-of-app.md#dashboard) names
this shape a dashboard, and [Outside it](reference/16-apps/02-outside-it.md#skulkrs-dashboard) lists its manifest.

## The UI kit, and a scene that is no document

**The data is the server's.** The page's only server is its own Vite server, in development or previewing a build. A plugin,
`server/plugin.ts`, runs the skulkr CLI and answers with what it prints, under `api/t/<tenant>/`, where a tenant is one
repository. Two answers make the map: `map` lists the areas, and `saturation` lists what the reviews of each have found.

The areas move only as the repository's main branch does, so the page asks for them every 15 seconds. The findings move
whenever a reviewer finishes, so the server also says when they changed. It says so over one WebSocket per page rather than
a stream of server-sent events, because a browser allows six HTTP/1.1 connections to a host across all its tabs, and a
stream per tab would leave too few for the data.

```mermaid
flowchart LR
  cli["skulkr CLI"] --> plugin["Vite plugin"]
  plugin -- "GET map" --> areas["useSkulkrMap"]
  plugin -- "GET saturation" --> found["useSaturation"]
  plugin -. "WebSocket:<br/>changed" .-> found
  areas --> layout["layoutMap:<br/>squarified treemap"]
  found --> specs["mapNodeSpecs"]
  layout --> specs
  specs --> sync["syncMapScene,<br/>inside scene.untracked"]
  sync --> scene["The scene:<br/>map and breath layers"]
  scene --> map["SceneCanvas:<br/>map layer, pick"]
  scene --> breath["SceneCanvas:<br/>breath layer only"]
```

**A change is a request.** Moving an area up a queue, pausing a stage, or setting an area's priority is a POST the server
carries out, and none of them writes to the scene. The page shows the change at once by laying it over the last listing,
and drops it when a listing read since the write arrives. By then the server's own answer says the same thing.

**The map is a scene, rebuilt as a view.** `createMapScene` calls `createScene`, the form of
[Chapter 2](02-a-scene-and-a-canvas.md)'s scene that needs no React. It declares two system layers, `map` and `breath`
([Chapter 5](05-the-scene-tree.md)), and registers one painter for that scene alone ([Chapter 4](04-painting.md)). weasel
has no treemap layout, so the geometry is the app's: `squarify` in `mapLayout.ts` keeps each cell near square, applied to
the areas nested by their paths. `mapNodeSpecs` turns that layout into a list of node specs, each with an id, a parent, a
pose, and the data the painter reads, and `syncMapScene` makes the scene hold exactly that list.

| | A document ([Chapters 6](06-ops.md), [7](07-history-and-undo.md), [11](11-saving-and-loading.md)) | The dashboard's scene |
|---|---|---|
| Changed by | The person, through actions that write ops | A new answer from the server, through `syncMapScene` |
| Writes | Recorded in batches, so undo restores them | Inside one `scene.untracked` call per refresh, so nothing is recorded |
| Kept | Saved with `toJSON` and its history | Never: the server's answer is the record, and the browser keeps the last map so a reload draws at once |
| Identity | Ids minted on insert | Ids from the data: an area's id is its node's id, and a package's frame is `package:<name>` |
| Selection after a change | Restored by undo | Kept, because the node it names keeps its id |

[Chapter 6](06-ops.md) introduced `untracked` for writes that are not edits, such as a file streaming in. Here every write
is one. `syncMapScene` compares each spec with the node it has and writes only the difference, so a refresh that changed
one area updates one node.

**Frames are marks that hold children, not groups.** A package is a frame whose cells are its children. By the comment on
`MapNodeSpec`, a group would not do: a press on a group's child selects the group until it is entered
([Chapter 8](08-selection-and-groups.md)), and a click here has to land on the area. The painter's `silhouette` makes the
rest of the rule ([Chapter 18](18-picking-affordances-and-cursors.md)). A cell picks by its box, or by its prism when the
map raises it, and a frame only by its title band, so a click on the title picks the whole package.

**One preset, and a click rule of its own.** The map's canvas takes `features={[presets.pick]}` and nothing else
([Chapter 17](17-presets-and-contributions.md)). A click there replaces the selection, and the app also wants a second
click on the picked area to unpick it. No option in [Chapter 8](08-selection-and-groups.md)'s click policy gives that, so
the element around the canvas notes the selection on `pointerdown`, in the capture phase, and clears it on `click` if the
press left the same area picked.

A preference lets the map zoom and pan, and then any drag pans it. `pick` selects on the press, which is also how a pan
starts, so the canvas trades it for the outline and the `view` preset, and the same `click` handler does the picking.

**The page owns the selection.** The map, the queues, the ledger list, and the history all show which areas are picked. So
none of them keeps its own: the page holds one pick, the map's `useSelection` follows it, and a click on any of them
changes it. Cmd-click adds an area from any panel. On the map, the element around the canvas takes that press before the
canvas sees it and hands the area to the page.

**Colors read from the page's CSS.** `palette.module.css` defines the map's colors once, as custom properties over the
theme's tokens, and the page's own elements read them there. A canvas can't, so `useMapPalette` renders hidden probe
elements in those classes, reads each one's computed color and font, and reads them again when core's `watchThemeOf`
reports a theme change. [Chapter 31](31-themes-icons-and-cursors.md) has a canvas read the theme's resolved record
instead, and [Reaching the canvas](reference/11-app-chrome/03-themes.md#reaching-the-canvas) says a canvas never reads
`getComputedStyle`. The probes are how the app gives its canvas colors that exist only in its own stylesheet, some of them
mixed there with `color-mix`.

**Charts are SVG of its own.** The chart of an area's reviews, the chart of when to stop, and the charts of defects
and dollars over time are `<svg>` elements written in React. None is a chart node on a scene
([Chapter 46](46-scales-charts-and-simulations.md)), because nothing in them is edited, or picked through a canvas.
The one piece of `@weasel-js/scale` in the app is the `warpScale` that places an area's value on the map's color
ramp.

## Preferences and resizable panels

**A setting is kept by whoever owns it.** A color ramp is the viewer's, a pane's width is this window's, and how many
reviews may run at once is the repository's, whoever is looking.

| Setting | Kept by | Examples | Changed in |
|---|---|---|---|
| A dashboard preference | One prefs store over `DASH_PREFS`, in this browser | The heat ramps, what the map is colored by, the loupe | `PrefsDialog` in its `rail` layout, and the controls beside the map, which write the same leaf through `useDashPref` |
| A view of this browser | `useViewerPref`: one `localStorage` key each | Every pane's size, the color mode, the queue shown | The control itself |
| The server's | Tables the skulkr CLI reads and writes | Which model runs each stage, how many run at once, when a review stops | The dialog's Agents and Stop gates tabs |

**Some preferences are kept per repository.** `DASH_PREFS` is a `pref.group` of groups
([Chapter 20](20-schemas-and-stores.md)), and it holds one leaf for what the map is colored by, though each
repository keeps its own choice. The store knows nothing of that. [Chapter 20](20-schemas-and-stores.md) put a
store on a storage adapter so that it never talks to `localStorage` itself, and the app uses that seam.
`repoStorage` spreads `localStorageAdapter` and keeps the records of those leaves under the name of the repository
shown. When the page shows another repository, the adapter tells the store which values differ, as if they had been
changed, and the open dialog and the map follow.

**The server's tables are drawn by the app.** The Agents and Stop gates tabs are each one leaf of the schema, of a kind the
app names itself, and `PrefsDialog` takes a renderer for each kind in its `renderers` prop. The renderer reads its table
from the server and writes it back there, so nothing of it is kept in the browser. An earlier version did keep these
settings as records in the store. By the comments on `DASH_MIGRATIONS`, every repository shown had shared the browser's one
copy of the stop gates, and a migration now deletes the records it left behind.

**Panes are resizable, and their sizes are the viewer's.** Every seam between the page's panes is a `ResizeHandle`
([Panels are resizable](reference/11-app-chrome/01-the-ui-kit.md#panels-are-resizable)). Its `onInput` sets the size for
now and its `onChange` stores it, so a drag stores once, where it ends. [Chapter 30](30-the-ui-kit.md) kept Stoat's sidebar
width in its preferences store as a hidden leaf. The dashboard keeps sizes outside its store, so the dialog's Reset all
leaves the layout as it is.

## Keeping the frame rate steady while data streams in

The page is meant to be left open, and while reviews run its data changes every few seconds. The app has no frame loop of its
own: its source calls neither `requestAnimationFrame` nor `useVisibleRaf` ([Chapter 41](41-time-and-the-animator.md)). What
moves on the page moves because data arrived, because a kit component scheduled its own redraw, or because the browser runs
a CSS animation. Each stage of a refresh does as little as it can:

| Stage | What could cost | What the dashboard does |
|---|---|---|
| The server's builds | Building the listing for each file a run writes | A change waits 300 ms for more, one build runs at a time, and the page is told only when the listing's text changed |
| Requests | Asks piling up, since a listing is megabytes | One ask for the listing is out at a time: every 30 seconds, every 5 while a review runs, and at once when told of a change |
| Parsing and React | Rendering every row again for an answer that changed one | `useSaturation` drops an answer the same to the byte as the last; `keepUnchanged` gives each ledger that reads the same its previous object; `useRowCache` returns a row's element while its inputs are the same |
| Scene writes | A refresh that rewrites every node | `syncMapScene` writes only what differs, in one `untracked` call, which subscribers hear once ([Chapter 6](06-ops.md)) |
| Painting the map | Walking every node each frame | `layers={{ scene: { cache: true } }}`: a scene layer whose nodes did not change is not walked again ([Command caching](reference/04-drawing/05-render-layers-and-slots.md#command-caching)), which holds because the painter reads nothing but its node |
| The first frame | Compiling shaders when the first map arrives | `main.tsx` calls the renderer's `warmPrograms` before React renders ([The renderer](reference/04-drawing/02-the-renderer.md#warmprograms)) |

The React row was learned the hard way. By the comments in `useSaturation.ts` and `rowCache.ts`, a refresh every 5 seconds
rendered every row again while runs were live, and kept a tab's core busy without a break.

**The breath layer.** An area under review breathes: its cell fades toward its run's color and back. Done in the painter,
that would walk the map's layer again on every frame. So `mapNodeSpecs` gives each live cell a copy on the `breath` layer,
drawn at full breath and unpickable, so that a press lands on the cell beneath. The treemap mounts a second `SceneCanvas`
over the first, on the same scene, with no features ([Chapter 37](37-more-than-one-view.md)). `layerVisibility` has the first
show only the map and the second only the breath. A CSS animation on the second canvas's container then fades it out and in,
and neither canvas draws anything new.

Two details keep that honest. The fade goes in steps, 15 a second, because each change redraws the middle of the page, and
a smooth fade would do so at the display's full rate. And where a raised cell stands in front of a live one, the breath
layer holds a cut in that cell's shape, which erases what is under it, so the breath stays behind.

**Running times that do not redraw the page.** How long a run has been going changes every second, while its data comes every
few. `liveTime.ts` turns each such time into clock's `Reading`: a value, the host time it holds at, and a rate
([Readings](reference/08-motion/01-clocks.md#readings)). The value comes from the server's own clock when it built the
listing, and the host time is when that listing reached the page, so a server and a browser whose clocks disagree still
show the right time.

ui's `LiveQuantity` draws a reading. It sleeps until its text would next change, and then only the readout renders again,
not the row or the card it sits in. It does nothing while the tab is hidden or it is scrolled out of view, and the page
stops asking for the map then too. When the tab comes back, the page asks for the map at once, and each running time is
already right, because a reading is worked out from the clock and never counted up.
