# 58. skulkr's dashboard: live data with no document

skulkr runs nightly code audits over a git repository: pairs of reviewers read an area of the code blind, and the
overlap of their findings estimates how many defects the area still holds. Its dashboard is a live page of that work:
a treemap of the areas shaded by what is estimated left, a lane for each area a running round holds, the rounds
chart, the jobs coming back, the queue, and what failed when a round's fixes were tested together. This chapter
reads skulkr at 6909233 (2026-12-13), only its `dashboard/` package, for three decisions: a scene that is a view of
a server's data and never a document, settings kept in three places behind one dialog, and a page that stays quiet
while the data keeps arriving. Modules and functions are named in prose, not quoted, and each claim is from the source unless it
cites the app's README.

The package installs 22 `@weasel-js` packages from npm, each at exactly `2.1.0`, and `@msb235/blits` at `^1.11.0`.
Its source imports nothing from `font`, `loupe`, or `paint`, which the packages it does import depend on.
[Outside it](reference/16-apps/02-outside-it.md#skulkrs-dashboard) lists the manifest and how a weasel checkout can
stand in for the published packages. The app's parts, and the chapters that taught what each is built on:

| Part | Where | Built on | Chapter |
|---|---|---|---|
| Entry | `main.tsx`, `colorMode.tsx` | `IconRegistryProvider`, `ThemeProvider` with `defineTheme`, `WeaselProvider`; a color mode kept per viewer | [9](09-actions.md), [31](31-themes-icons-and-cursors.md) |
| Frame | `Shell.tsx`, `Pages.tsx`, `pageView.tsx` | A header and a body of its own; ui's `SegmentedBar` switches between the Scour and Audits pages by the URL hash | [30](30-the-ui-kit.md) |
| Data | `dataSource.ts`, `useSkulkrMap.ts`, `mapEvents.ts`, `useSaturation.ts` | `fetch`, an `EventSource`, and registry's `after` between polls | None |
| The map | `auditScene.ts`, `auditPainter.ts`, `mapLayout.ts`, `Treemap.tsx` | `createScene` with two system layers, a registered painter, untracked writes, and a `SceneCanvas` with the `pick` preset | [2](02-a-scene-and-a-canvas.md), [4](04-painting.md), [5](05-the-scene-tree.md), [6](06-ops.md), [17](17-presets-and-contributions.md) |
| Picking | `AuditsPage.tsx`, `useQueueSelection.ts` | `useSelection` on the map; `select` and `intentOf` for the queue's rows | [8](08-selection-and-groups.md), [18](18-picking-affordances-and-cursors.md) |
| Lanes | `LiveRuns.tsx`, `clock.ts`, `stepsLane.ts`, `clockLane.ts` | ui's `SpanStrips` | [30](30-the-ui-kit.md) |
| Charts | `RoundsChart.tsx`, `CalibrationChart.tsx`, `saturation/DelveChart.tsx`, `saturation/GateChart.tsx` | SVG of its own, with `niceDomain`, `stepTicks`, `tickStep`, and `warpScale` from scale | [46](46-scales-charts-and-simulations.md) |
| Running times | `liveTime.ts`, `runData.ts` | clock's `Reading`, ui's `LiveQuantity` and `QuantityText`, quantity's displays | [41](41-time-and-the-animator.md) |
| Settings | `dashPrefs.ts`, `laneStorage.ts`, `viewerPref.ts`, `PrefsButton.tsx` | A prefs schema, `usePrefsStore` over a storage adapter of its own, `PrefsDialog` | [20](20-schemas-and-stores.md), [21](21-one-schema-every-surface.md) |
| Panes | `AuditsPage.tsx`, `saturation/SaturationPage.tsx` | `ResizeHandle`, `SidebarPanel`, `Tabs`, `Tree`, `DataGrid`, `ItemList`, `Tooltip`, `Popover` | [30](30-the-ui-kit.md) |
| Loupe | `Treemap.tsx` | hud's `useHud`, `useHudContribution`, and `useLoupe` | [30](30-the-ui-kit.md) |

What it leaves out shapes it as much. There is no frame from the engine: neither `EditorShell`
([Chapter 32](32-the-editor-frame.md)) nor labkit ([Chapter 33](33-instruments-and-trials.md)). There is no
`useScene`, no history, no saving, no tool, and no action of the app's own. Its keys are `keydown` listeners on the
page, not bindings ([Chapter 15](15-keys-scopes-and-keymaps.md)): F2 toggles the loupe, Cmd+comma opens the
preferences, `[` and `]` step back and forward through the areas picked (`usePickHistory`), and Escape clears the
pick. [Shapes of app](reference/16-apps/03-shapes-of-app.md#dashboard) names this shape a dashboard.

## The UI kit, and a scene that is no document

**The data is the server's.** The page's only server is its own Vite server, in development or previewing a build: a
Vite plugin (`server/plugin.ts`) runs the skulkr CLI on each request and answers routes under `api/t/<tenant>/`, the
map at `map`, an area's defects at `area`, and the Scour page's ledgers at `saturation`. `api/t/<tenant>/events` is a
server-sent event stream that pushes the whole map as JSON after each build that changed it. `dataSource.ts` holds
every route in one place, and answers each with a static file instead when the page is built as a snapshot
(`SNAPSHOT`), or with null for what a snapshot cannot do, such as pinning an area; each feature turns itself off on a
null. Every change the page asks for, such as pinning an area, bumping it in a queue, or setting its priority, is a
POST that the server carries out, and none of them touches the scene: the server builds the map again, and the new
map arrives like any other.

```mermaid
flowchart LR
  cli["skulkr CLI"] --> plugin["Vite plugin:<br/>api/t/&lt;tenant&gt;/map,<br/>events"]
  plugin -- "SSE: map" --> hook["useSkulkrMap"]
  plugin -- "GET while the<br/>stream is down" --> hook
  kept["localStorage:<br/>the last map"] --> hook
  hook --> layout["layoutMap:<br/>squarified treemap"]
  layout --> specs["auditNodeSpecs"]
  specs --> sync["syncAuditScene,<br/>inside scene.untracked"]
  sync --> scene["The scene:<br/>map and breath layers"]
  scene --> map["SceneCanvas:<br/>map layer, pick"]
  scene --> breath["SceneCanvas:<br/>breath layer only"]
```

`useSkulkrMap` starts from the map this browser drew last, kept in `localStorage` under the route, so a reload draws
at once and the first answer replaces it. While the stream is open the page asks for nothing; while it is down, the
page asks every 15 seconds, never while the tab is hidden, and once more when it becomes visible. A failed ask keeps
the last map and says why above it.

**The map is a scene, rebuilt as a view.** `createAuditScene` calls `createScene`, the form of
[Chapter 2](02-a-scene-and-a-canvas.md)'s scene that needs no React, and the page holds the result in `useState`. It
declares two system layers, `map` and `breath` ([Chapter 5](05-the-scene-tree.md)), and registers one painter with
`nodeShapesOf(scene).register(AUDIT_PAINTER)` ([Chapter 4](04-painting.md)). The treemap's geometry is the app's:
`squarify` in `mapLayout.ts` is the squarified algorithm, which keeps each cell near square, applied to the areas
nested by their paths and sized by their source files. weasel has no treemap layout. `auditNodeSpecs` turns that
layout and the areas into a list of node specs, each with an id, a parent, a pose, and data the painter reads, and
`syncAuditScene` makes the scene hold exactly that list.

| | A document ([Chapters 6](06-ops.md), [7](07-history-and-undo.md), [11](11-saving-and-loading.md)) | The dashboard's scene |
|---|---|---|
| Changed by | The person, through actions that write ops | A server push, through `syncAuditScene` |
| Writes | Recorded in batches, so undo restores them | Inside one `scene.untracked` call per refresh, so nothing is recorded |
| Kept | Saved with `toJSON` and its history | Never: the server's JSON is the record, and the browser keeps the last one |
| Identity | Ids minted on insert | Ids from the data: an area's id is its node's id, a package's frame is `package:<name>` |
| Selection after a change | Restored by undo | Kept, because the node it names keeps its id |

[Chapter 6](06-ops.md) introduced `untracked` for writes that are not edits, such as a file streaming in. Here every
write is one. `syncAuditScene` adds a node it lacks, moves one whose parent changed, sets a pose only where it
differs, updates data only where `deepEqual` says it differs, removes what the specs no longer name with
`removeMany`, and reorders siblings only where their order changed, since a raised map paints back to front.

**Frames are marks that hold children, not groups.** A package is a frame whose cells are its children, posed in its
frame. By the comment on `AuditNodeSpec`, a group would not do: a press on a group's child selects the group until
it is entered ([Chapter 8](08-selection-and-groups.md)), and a click here has to land on the area. The painter's
`silhouette` makes the rest of the rule ([Chapter 18](18-picking-affordances-and-cursors.md)): a cell picks by its
box, or by its prism when raised, and a frame only by its title band, and only where the page sets `framesPickable`.

**One preset, and a click rule of its own.** The map's canvas takes `features={[presets.pick]}` and nothing else
([Chapter 17](17-presets-and-contributions.md)). Its selection is `useSelection({ scene, mode: 'single' })`, whose
click always replaces. The app wants a second click on the picked area to unpick it, which no option in
[Chapter 8](08-selection-and-groups.md)'s click policy gives, so the treemap's host notes the selection on
`pointerdown` in the capture phase and clears it on `click` if the press left the same single area picked. The
selection outline follows each cell's shape and shows faintly where cells drawn later cover it
(`outline: { follow: 'shape', mask: { hidden: 0.35 } }`). Hover reaches the page through the canvas's `onHover`,
and the side panel shows the hovered area before the picked one.

**The same treemap on both pages.** The Scour page's `SaturationMap` creates its own scene and selection and renders
the same `Treemap` with `bare` (no audit history marks), `rises` (each area raised as a prism by a metric, drawn back
to front by `backToFront`), and `framesPickable`, so a click on a package's title band picks the whole group.

**Colors read from the page's CSS.** `palette.module.css` defines the map's colors once, as `--audit-*` custom
properties over the theme's tokens, and the DOM reads them there. `useAuditPalette` renders hidden probe elements in
those classes, reads each one's computed color and font, and reads them again whenever core's `watchThemeOf` reports
a theme change. [Chapter 31](31-themes-icons-and-cursors.md) has a canvas read the theme's resolved record instead,
and [Reaching the canvas](reference/11-app-chrome/03-themes.md#reaching-the-canvas) says a canvas never reads
`getComputedStyle`. The probes are how the app gives the canvas colors that exist only in its own stylesheet, mixed
with `color-mix` and rewritten by a preference.

**Lanes are the kit's.** Each running round's areas are rows of ui's `SpanStrips`, one span per step, either as a
grid of steps or on the round's clock, chosen by a preference. The clock view's ruler comes from `clockRuler`, which
ticks on round minutes of the viewer's clock; its playhead is the map's `generated` time, so the lanes advance
when a map arrives, not on a timer. A span's caption is React content, so a running step's node name pulses through
CSS.

**Charts are SVG of its own.** The rounds, calibration, delve, and gate charts are `<svg>` elements written in React
at the size `useElementSize` measures, with ticks from scale's `niceDomain`, `stepTicks`, and `tickStep`. The heat
scale that shades the map and the legend is a `warpScale`, linear or over `Math.log1p`. The charts are not chart nodes
on a scene ([Chapter 46](46-scales-charts-and-simulations.md)): nothing in them is picked through a canvas or edited.
When the gate that tests a round's branches together fails, the round's shared "all areas" lane holds a "what
failed?" button that opens ui's `Popover`, listing the failed tests by file with the first line of each error.

## Preferences and resizable panels

**Three places to keep a setting.** The dashboard sorts what it remembers by whose it is:

| Setting | Kept by | Examples | Changed in |
|---|---|---|---|
| A dashboard preference | One prefs store over `DASH_PREFS`, under the prefix `skulkr.dashboard.prefs.` | The heat ramps, what each map is colored by, the loupe, the lanes' view | `PrefsDialog` in its `rail` layout, and the controls beside the map, which write the same leaf through `useDashPref` |
| A view of this browser | `useViewerPref`: one `localStorage` key each, `skulkr.dashboard.<key>` | Every pane's size, the color mode, the queue shown | The control itself |
| The tenant's | The server, through `skulkr lane` and `skulkr gate` | How many delves run at once, the stop gates and their thresholds | The dialog's Runs and Stop gates tabs |

**One schema draws the dialog.** `DASH_PREFS` is a `pref.group` of groups ([Chapter 20](20-schemas-and-stores.md)):
numbers with sliders and units, booleans, enums, colors, and `pref.ramp` leaves. `PrefsButton` hands the store's form
to `PrefsDialog` ([Chapter 21](21-one-schema-every-surface.md)), with a Reset all button in its footer. When the app
reorganized its tabs, `DASH_MIGRATIONS` moved each stored path to its new place or dropped it, so a viewer's earlier
choices survived the move.

**The tenant's settings go through a storage adapter.** [Chapter 20](20-schemas-and-stores.md) put a store on a
storage adapter so that it never talks to `localStorage` itself. `createTenantStorage` uses that seam: it spreads
`localStorageAdapter` and overrides three methods.

| Method | What it adds |
|---|---|
| `set` | After writing locally, a key among the Runs or Stop gates prefs is POSTed to the tenant shown. A refusal reads the tenant's values back and throws, so the dialog shows what the tenant holds. |
| `delete` | A reset deletes the record, then sends the schema's default for that leaf (`prefStoredReset(prefLeafAt(...))`), so the tenant does not keep a value the dialog no longer shows. |
| `subscribe` | Also hears `bindLanes` and `bindGates`, which read a tenant's values into storage when the Scour page shows a tenant, so the open dialog follows. |

The dialog, the store, and the schema know nothing of the server: a schema-drawn form edits settings that live in
another process, and the only new code is an adapter.

**Panes are resizable, and their sizes are the viewer's.** Every seam between the Audits page's panes is a
`ResizeHandle` with `min`, `max`, and `invert` for a trailing pane
([Panels are resizable](reference/11-app-chrome/01-the-ui-kit.md#panels-are-resizable)). `onInput` sets the size for
now and `onChange` stores it, so a drag stores once, where it ends. The sizes reach the layout as CSS custom properties
set on the page's root, such as `--audit-aside-width`, and the Scour page's seams work the same way.
[Chapter 30](30-the-ui-kit.md) kept Stoat's sidebar width in its preferences store as a hidden leaf; the dashboard
keeps sizes outside its store, so Reset all leaves the layout as it is.

**The color mode is a viewer setting.** `ColorModeProvider` keeps `light`, `dark`, or `auto` with `useViewerPref`,
resolves it with theme's `useResolvedColorMode`, and hands the mode to `ThemeProvider`'s `selection`
([Chapter 31](31-themes-icons-and-cursors.md)). ui's `ColorModeControl` in the header changes it.

## Keeping the frame rate steady while data streams in

The app's source has no frame loop of its own: it calls neither `requestAnimationFrame` nor `useVisibleRaf`
([Chapter 41](41-time-and-the-animator.md)). What moves on the page moves because data arrived, because a kit
component scheduled its own redraw, or because the browser's compositor runs a CSS animation. Each stage of a
refresh does as little as it can:

| Stage | What could cost | What the dashboard does |
|---|---|---|
| The server's builds | A build takes a core for a second or more, by the comment in `server/feed.ts` | A change waits 300 ms for more, builds start at least 2 seconds apart and one at a time, and a map is pushed only when the build changed it |
| Requests | Asking while nothing changed | No polling while the stream is open or the tab is hidden; the Scour listing asks every 30 seconds, every 5 while a scour runs, and at once on a `changed` push |
| Parsing and React | Re-rendering every row for an identical answer | `useSaturation` drops an answer byte-for-byte the same as the last; `keepUnchanged` gives each ledger whose JSON did not change its previous object; `useRowCache` returns a row's element while its inputs are the same objects |
| Scene writes | A refresh that rewrites every node | `syncAuditScene` writes only what differs, all inside one `untracked` call, which subscribers hear once ([Chapter 6](06-ops.md)); the palette is replaced only when `deepEqual` says it changed |
| Painting the map | Walking every node each frame | `layers={{ scene: { cache: true } }}`: a scene layer whose nodes did not change is not walked again ([Command caching](reference/04-drawing/05-render-layers-and-slots.md#command-caching)), which holds because the painter reads nothing but its node |
| Live cells | A pulse on every frame | The breath layer, below |
| Running times | A readout that renders every frame | `LiveQuantity`, below |
| The first frame | Compiling shaders when the first map arrives | `main.tsx` calls core's `warmPrograms` before React renders ([The renderer](reference/04-drawing/02-the-renderer.md#warmprograms)) |

The comments in `useSaturation` and `rowCache.ts` record why the last two React measures exist: with runs live,
refreshes every 5 seconds re-rendered every row and kept a tab's core busy.

**The breath layer.** A cell an area's running round holds breathes toward its phase's color. `auditNodeSpecs` gives
each live cell a copy on the `breath` layer, unpickable so a press lands on the cell beneath, drawn at full breath.
The treemap mounts a second `SceneCanvas` over the first, on the same scene, with no features and
`layerVisibility` showing only `scene:breath`, while the main canvas shows only `scene:map`
([Chapter 37](37-more-than-one-view.md)). Both cache their scene layers, so a layer is walked again only after a
refresh changed its nodes. The breathing is
the CSS animation `breathe` on the second canvas's container, fading it out and in every 1.6 seconds, so the
compositor does the work and no script runs a frame. `useSharedBreath` sets every such animation's `startTime` to 0
after each render, so the map and the fix shelf breathe in step even when React remakes an element. A copy of any
raised cell standing in front is added to the breath layer as well, so the breath stays hidden behind it. The second
canvas unmounts while the loupe is open and when no area is live, and `prefers-reduced-motion` stops the animation.

The one animation the dashboard runs on a frame loop is the recut flash, an outline on the areas a round made or
split. `animator.tween` fades it over 1.8 seconds, and each tick writes the cell's data inside `untracked`, not
through the overrides of [Chapter 42](42-animating-a-scene.md), so the cached map layer is walked again on every
frame of the fade.

**Running times that do not redraw the page.** A round's elapsed time, a job's age, and a scour's clock run on between
maps. `liveTime.ts` turns each into clock's `Reading`: a value, the host time it holds at, and a rate
([Readings](reference/08-motion/01-clocks.md#readings)). The time comes from the snapshot's own `asOf`, stamped with
the `performance.now()` at which it reached the page, so no clock skew between the server, the fleet, and the browser
shows; a repeated snapshot keeps its earlier stamp, so a running clock never jumps back. ui's `LiveQuantity` draws a
reading. Between readings it sleeps until its text would next change, and wakes through its own `useVisibleRaf`, so
it does not tick while the tab is hidden or it is scrolled out of view. Only the readout re-renders, and its box never
shrinks, so a digit gained shifts what follows it once.
