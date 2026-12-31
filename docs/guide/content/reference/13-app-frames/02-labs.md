---
packages: [labkit]
---

# 13.2 Labs

`@weasel-js/labkit` builds **labs**: pages where parameters change and something redraws. A lab hosts
**instruments**, each a self-contained experiment that owns a `config` (the settings its control panel edits) and a
`state` (what it is doing now) and renders from both. Each open instrument gets a **trial**, one tile of the lab's
workspace, and the trial supplies what goes around it: a control panel, a toolbar, a sidebar, undo, snapshots,
persistence, a camera, and drawing tools, each switched on by a field the instrument declares.

| Import | Carries | Not in the root |
|---|---|---|
| `@weasel-js/labkit` | `<Lab>`, `defineInstrument`, `f`, `ControlPanel`, the trial hooks, chrome, annotations, the scene trial, and the storage adapters, from `@weasel-js/storage`. Also re-exports ui's property rows, `Button`, `Select`, `SegmentedBar`, and the rest, so chrome built on labkit needs no ui dependency. | |
| `/config` | `f`, the node classes, `AUTO`, paths, `resolveConfigSchema`, and `configFromPrefs` and `configFromParams`. | The last two, and `applyConfigWrite` |
| `/controls` | `ControlPanel`, `ControlMatrix`, `inDialog`, and `createLabConfigSource`. | |
| `/canvas` | `CanvasStack`, `Stage`, `Orbit`, `CameraInput`, and the coordinate helpers. | `STAGE_VIEW_ID`, `useCameraView`, `LinkedCursor`, and others |
| `/layers` | `LayerList` and the layers capability's types. | |
| `/undo` | The `UndoCapability` type. | |
| `/state` | The lab store, the storage adapters, `useTrialState`, `usePersistedState`, `useKeptValues`, `<Persistence>`, and serialization. | `createLabStore`, `serializeTrials`, `SingletonExperimentProvider`, and others |
| `/job` | `useJob` and the job capability's types. | |
| `/surface` | Tiled-surface hooks for a renderer of the instrument's own. | |
| `/primitives` | `PersistedFloatingPanel`, `Split`, and `JobProgress`. | |
| `/link` | `packLink`, `unpackLink`, `hashLink`, and `useHashLink`: a lab's state as a shareable URL hash. | |
| `/theme` | `interstellarTheme` alone. | |
| `/loupe` | `LensRegion`, `LOUPE_FULL`, `createFullLoupe`, and the lens overlay's pieces. | All of it |
| `/loupe/lite` | `LiteLoupe`, `LOUPE_LITE`, and `useLoupe`; loads neither `/loupe` nor core's barrel. | All of it |
| `/overview` | `TrialOverview`, a floating panel showing a trial's whole content. | All of it |
| `/dragdrop` | `Palette`, `DragGhost`, `useDragDrop`, and `DragOverlay`. | All of it |
| `/weasel-canvas` | `SceneViewCanvas`, `renderSceneToCanvas`, and `buildSceneViewCommands` from core; `MinimapCanvas` and `computeFitView` from `@weasel-js/minimap`. | All of it |
| `/vite` | `labRoutes()` and `labStale()`. Node only, and needs `vite`. | All of it |
| `/styles.css` | The one stylesheet: labkit's components, the theme tokens, and the ui components it passes through. An app imports it. | |

Its peers are `@weasel-js/core`, `@weasel-js/text-tools`, and `@weasel-js/theme` (pinned to the same version),
`react` and `react-dom` (`^19.0.0`), and `vite` (`^8.0.0`, optional, loaded only by `/vite`). core is a peer so a lab
shares the app's one copy of core's module-global registries; with two copies, a content handler or paint kind
registered through one is invisible to the other. The tier is `other`, and [§1.2](../01-orientation/02-packages.md)'s
map gives it as React, a browser, and WebGL2 (`weasel.needs`). Glyphs come from the app's icon registry, which
labkit does not mount: without an `IconRegistryProvider` above the lab, every button draws a placeholder and warns.

Neighbors: the schemas a config resolves to are [§12.1](../12-settings/01-schemas.md), and `ControlPanel` among the
other surfaces one schema draws is [§12.4](../12-settings/04-one-schema-every-surface.md#lab-controls); the loupe is
[§11.8](../11-app-chrome/08-the-loupe.md#labkits-lenses); themes, [§11.3](../11-app-chrome/03-themes.md); kernel3d's
camera behind an orbit, [§10.1](../10-other-spaces/01-3d.md); clocks, [§8.1](../08-motion/01-clocks.md); storage
adapters and record caches, [§2.6](../02-foundations/06-storage.md); `History`,
[§2.4](../02-foundations/04-history.md). Core's page-stepping presentation is [§8.6](../08-motion/06-presentation.md),
a different thing from a lab's. The forge workshop is [§13.3](03-the-component-workshop.md),
devtools [§14.1](../14-tooling/01-devtools.md), and an editor's frame [§13.1](01-the-editor-frame.md).

## A lab, an instrument, a trial { .react }

`defineInstrument<TS, TC, TItem = unknown>(spec)` returns `spec` unchanged, by reference; it exists to infer the
state and config types. TypeScript infers all three type arguments or none, so a call naming `TS` and `TC` leaves
`TItem` at `unknown`. `defaultConfigOf(instrument)` is the config a new trial starts from: `defaultConfig()`, else the
schema's defaults, else `{}`.

| `Instrument` field | Meaning |
|---|---|
| `name` | The id a trial record names its instrument by. |
| `title`, `renderTitle(title, { config })` | The trial's title (default `name`), and a node drawn in its place in the title bar. |
| `initialState(config)` | Required. The state a new or reset trial opens on, given the config with auto paths resolved. |
| `config` | An `f.schema(...)`. Without it there is no settings panel. |
| `defaultConfig()` | Overrides the schema's defaults. |
| `render(ctx)` | Required. The instrument's DOM, rendered in a component of its own inside the trial, so its hooks see the trial's providers. With `canvas` it is an overlay above the layers; return `null` for the canvas alone. |
| `onConfigChange(config, prev, state)` | Returns the next state after a settings write. |
| `migrateConfig(stored)` | Moves a stored config's values to where the current schema keeps them. Runs on every read, so it must return a current config unchanged. Pair it with `migrateAutoPath` when renaming or removing an Auto-capable setting. |
| `migrateAutoPath(stored)` | Moves a stored dotted Auto path to its current path. Return the path unchanged if it is current, or `undefined` if the setting was removed. |
| `serialize(state)`, `deserialize(data, config)` | For state that is not plain data. Clone copies state through them. |
| `canvas`, `stage`, `orbit`, `layers`, `dragDrop`, `undo`, `tools`, `annotations`, `chrome`, `clock`, `job` | [Capabilities](#capabilities). |

`RenderContext<TS, TC>`, what `render` is handed:

| Member | Meaning |
|---|---|
| `state`, `config` | The trial's own; `config` current on every render, auto paths resolved. |
| `setState(next)` | One undo step. |
| `draftState(next)` | A state an edit passes through: every draft up to the `setState` that settles it is one step, and none where the state ends as it began. Settle a canceled drag too. |
| `setConfig(path, value)` | Writes one value by dotted path. |
| `showConfig(path, value)` | Writes a value that shows what the instrument's data holds: no undo step, no `onConfigChange`, no `useTrialConfigChange` handler. |
| `reportAuto(path, value)` | Says what an auto path came to ([Auto](#auto)). Call it from an effect or callback, never during render. |
| `over` | The settings of a schema the config is drawn over (`f.schema(nodes, { over })`), kept by the lab. |
| `trial` | `id`, `view` and `setView`, `zoom` and `setZoom`, `activeToolId` and `setActiveTool`, `setToolShortcuts`, `visibleLayers`, `pointer` (`get()` answers `{ world, viewId }` or `null`), `clock` (with a `clock` capability), and `snap(point)`. |
| `emit(event)` | Emits a named event, which `undo.snapshotOn` may list. |
| `job` | A `JobHandle`, with a `job` capability. |

### `<Lab>`

`<Lab>` mounts the runtime: a header (title, add-trial, zoom, theme switch), a menu bar, the workspace of trials,
and a loupe. With no `instruments` it has no trials and its `children` are the body, beside the header, menus, mode
switch, pages switcher, and `labChrome`.

| Prop | Default | Meaning |
|---|---|---|
| `instruments` | none | May change while mounted; an instrument that is a different object counts as replaced and its trials' configs are refilled, so hoist or memoize it. |
| `opening` | the first instrument | Instrument names a fresh lab opens, a trial of each. |
| `storageKey`, `storage` | none; IndexedDB | [Persistence](#persistence). Read once. A key ending in `':present'` throws a `RangeError`. |
| `title`, `documentTitle`, `footer`, `fallback` | | The header's name; `document.title` while mounted; the footer; what renders while a stored lab loads. |
| `mode`, `density`, `theme`, `nebula` | `'auto'`, `'comfortable'`, `interstellarTheme` | [Theming](#theming). A stored lab keeps the mode it was last switched to. |
| `pages`, `path` | none; the location | [Pages](#pages). |
| `chrome`, `labChrome`, `suppress`, `hide`, `sidebar`, `menus`, `menuBar`, `contextMenus`, `header`, `addTrial`, `zoom`, `shortcuts` | | [Chrome](#chrome). |
| `tools` | none | Lab-wide `TrialTool`s, the slot a trial with no tools of its own reflects. |
| `configRules`, `renderers`, `over` | | Rules run over every config leaf before labkit's own; control overrides by path or kind; the values of schemas configs are drawn over (in memory, shared, when omitted). |
| `clock` | none | The lab's own clock, which `clock: 'lab'` instruments share. Read once. |
| `marks` | `true` | Whether marks show at first; View, then Marks, toggles them, and a stored lab keeps the choice. |
| `expandOnDoubleClick` | `false` | A double-click also opens the trial in its lightbox; a function decides per `TrialRecord`. |
| `loupe` | `LOUPE_FULL` | [The loupe](#the-loupe-and-eyedropper). |
| `devtools` | development builds | [Devtools](#devtools-in-a-lab). |
| `present`, `seed`, `transport`, `still`, `messages`, `gestures` | | [Presenting](#presenting) and [camera gestures](#camera-gestures). |

`addTrial`, `cloneTrial`, `closeTrial`, `resetTrial`, and `reorderTrials` are pure functions over a
`TrialRecord[]`; `useLabContext` and `useLabCommands` reach the running lab's.

## Config and the control panel

`f.schema(nodes, { over? })` collects leaves and groups into an instrument's config; `ConfigOf<typeof config>` is its
type. Each leaf resolves to a prefs leaf ([§12.1](../12-settings/01-schemas.md)), so the panel, a prefs dialog, and the
schema editor read the same thing.

| `f.` | Leaf |
|---|---|
| `number(def?)` | A number; with no default it starts unset and is `clearable`. |
| `boolean(def)`, `string(def)`, `color(def)` | A checkbox (`.switch()`), text (`.textarea()`), a hex color (`.alpha()` for `#rrggbbaa`). |
| `enum(def, options)` | A fixed choice; the options' literals become the type with no `as const`. Handed a `def` of `undefined`, it starts unset and is `clearable`. |
| `curve(def)` | y = f(x) over x in [0, 1], held flat as `[x0, y0, x1, y1, …]`; a drag along it is one undo step. |
| `list`, `object`, `map`, `union(tag, variants)` | Compound values, each read and written whole at its key. `object` and `union` throw on a key holding `.` or a variant declaring the tag. |
| `value(def)` | A leaf whose kind the rule chain decides. |
| `custom(kind, def, validate?)` | A kind the lab supplies the control for through `renderers`. |
| `action(run)`, `alias(of)`, `label(text)`, `separator()` | A button, a row showing the leaf at path `of`, a line of text, a rule. They hold no value. |
| `group(children)` | A branch: its leaves nest under its key. |
| `prefs(section)`, `params(shape)` | A `PrefSection` or a `ParamShape` as a config ([§12.4](../12-settings/04-one-schema-every-surface.md#lab-controls)). |

A number leaf takes `range`, `min`, `max`, `step`, `suffix`, `unit`, `display`, `endless`, `stops`, `scale`,
`slider`, `input`, and `placeholder`. Every leaf takes `label` (default: the key, title-cased), `describe`, `icon`,
`short`, `hidden`, `block`, `heading`, `pair`, `per`, `meta`, `section`, `showIf`, `enableIf`, `render`, `dialog`,
`auto`, `initial`, `quote`, and `debounce(ms)` (milliseconds to wait before a live write lands; 0 commits every
keystroke). A group takes `label`, `describe`, `as`, `overflow`, `icon`, `lead`, `section`,
`showIf`, `enableIf`, `resettable` (a heading button returning its values to their defaults), and `motif`.

**Paths.** `f.group` nests a value: `paper: f.group({ width })` puts it at `config.paper.width`, addressed as
`'paper.width'` in `setConfig`, a renderer key, and everywhere else a path is taken. `.section('Advanced')` only puts
a heading over sibling rows and leaves their paths alone. `configValueAt`, `withConfigValueAt`, `hasConfigPath`,
`schemaNodeAt`, and `fillConfigDefaults` read and write by path. A stored config missing something the schema has
since gained is filled from the defaults as it loads.

### Auto

A leaf is **auto** when nobody pins it and the instrument decides its value. Only a leaf that says so can be:
`.auto()` lets it be and it reads `undefined`; `.auto(fn)` adds a resolver, handed the trial's own config (never the
values of a schema it is drawn over) with every other auto path resolved; `.initial(AUTO)` opens it auto (it throws on anything but `AUTO`); `.quote()` lets it be and reads out
`auto · 12` wherever a value is known. `AUTO` is a value: `setConfig('gap', AUTO)` unpins a path. Nothing stores the
sentinel: each boundary turns it into the trial's set of unpinned paths, and the pinned value stays underneath.

An auto row keeps its control live, ghosted, at the value in effect: the instrument's report, else the resolver's,
else the default. Any edit pins it. Shift-clicking the label, or clicking the pin dot, hands it back. A report from
`reportAuto` outranks the resolver, is never stored, is ignored for a pinned path, and is withdrawn by `undefined` or
`null`. `resolveAutoConfig` and `startAutoPathsOf` compute the same outside a trial.

### `ControlPanel` { .react }

`ControlPanel` draws a `ResolvedConfig` (`useResolvedConfig(f.schema(...))`, `useConfigSchema(instrument)`, or
`resolveConfigSchema(schema, rules?, over?)`). How it writes, `setConfig`, `setConfigs`, and `draftConfig`, is
[§12.4](../12-settings/04-one-schema-every-surface.md#lab-controls). What labkit adds:

| Prop | Default | Meaning |
|---|---|---|
| `errors` | none | Messages by path, each shown under its row. |
| `renderers` | none | Overrides by path (checked first) or kind; `null` collapses the row. |
| `over` | the schema's own | The schema this one's aliases point into. |
| `pack`, `layout` | `'pairs'`, `'inline'` | Two rows to a line or `'one-up'`; labels beside or `'block'` above. |
| `motif`, `spacing`, `align` | the default card | The `MotifFrame` motif of every group and section that names none, and the property list's spacing and alignment. |
| `collapse`, `collapsed`, `onCollapse` | heading alone | Folds sections. Given `collapsed`, the panel keeps no state; keys are a group's path, or `<group path>#<section label>`. |
| `auto`, `reported` | kept by the panel | The unpinned paths and the reported values. Without `auto`, the sentinel never reaches `setConfig`. |
| `showHidden`, `changed` | | Draw `hidden` leaves; mark rows as changed. |
| `title`, `collapsible`, `defaultCollapsed`, `twisty` | | Head the panel and fold it whole (key `''`). |

A trial with settings has Copy settings as JSON in its title bar: the values it runs with, an auto field at its
resolved value, an endless number as `"Infinity"`, a cleared one as `null`.

## Capabilities

A capability is a field on the instrument; declaring it is what makes the trial provide the matching chrome, and
they compose. Undo is the exception: it is on unless `undo: false`.

| Field | The trial then provides | Types from |
|---|---|---|
| `canvas` | A stack of layered `<canvas>` elements with pan and zoom, redrawing only the layers that changed. `layers: CanvasLayer[]`, each `{ id, timed?, draw(ctx, { state, config, over, zoom, elapsed, pass, phase }) }`, drawn in world coordinates; plus `worldSpec`, `initialView`, `minZoom`, `maxZoom`, `gestures`, and `rulers`. | root, `/canvas` |
| `stage` | Pan and zoom over the instrument's own DOM laid out at `size`; `initialView` (default: centered and fitted, `fitStage`), `overlay` drawn unzoomed, `gestures`, `rulers`. | root, `/canvas` |
| `orbit` | A 3D orbit camera for a renderer the instrument brings: `initialView` (a partial `Camera3d`), `limits`, `up` (default +y), `gestures`, `fixed`, `overlay`. `orbit: false` says the instrument keeps its own camera. | root, `/canvas` |
| `canvas.rulers`, `stage.rulers` | A Guides menu switching rulers, the guides dragged off them, and snapping to them (`trial.snap`), all off at first. `true` reads in CSS px; `{ unit?, lengths? }` otherwise. An orbit takes none. | root |
| `layers` | A sidebar list that hides and reorders the canvas's layers: `ids`, each a layer id or `{ id, label, alwaysOn? }`. | root, `/layers` |
| `annotations` | [Annotations](#annotations). | root |
| `dragDrop` | A palette to drag from and a drop pipeline: `palette`, `onDrop(worldPos, item, state, config)` returning the state, `onDragOver` returning `{ ok, reason? }`. A drop emits `canvas.itemAdded`. `pickUp` is not called yet and warns in development. | `/dragdrop` |
| `undo` | [Undo](#undo): `{ snapshotOn?, maxDepth? }`. | `/undo` |
| `job` | Starts async work and folds its results into state: `run({ config, state, signal })` yields `JobEvent`s, `onItem` folds each, `key` re-runs it, `auto` (default false) starts it on mount, Reset, and a loaded snapshot, and `begin` clears the last run's results. Aborts on unmount and on a key change, and draws progress and a cancel control. | `/job` |
| `clock` | Playback time on `trial.clock`, a `ClockSpec` ([§8.1](../08-motion/01-clocks.md)); a `timed` layer redraws as it moves. `'lab'` plays on `<Lab clock>`; a function of the config follows it. Outside a presentation no play controls are drawn: add a `<TrialTransport>` contribution. | root |
| `tools` | A palette region and the trial's own tool slot: `{ tools: TrialTool[], initial? }` (default: the first). | root |
| `chrome` | Contributions keyed to a region ([Chrome](#chrome)). | root, `/chrome` |

**Cameras.** A trial has at most one. `canvas` wins over `stage`, whose DOM it then lays over its layers; `orbit`
beside either throws, and so does `dragDrop` without `canvas`. The camera lives in the trial's `view`, so it persists,
Clone copies it, and Reset returns it to `initialView`; until a sized `initialView` is measured, `view` is `null`.
`trial.zoom` is a 2D view's zoom or an orbit's opening distance over its distance now. Chrome reads an orbit with
`useTrialOrbit()`, and the renderer with `useOrbitView()`; an instrument that draws 3D without declaring `orbit`
warns in development. `labScreenToWorld`, `labWorldToScreen`, `labZoomAt`, `centerOn`, and `applyCamera` convert
and move a 2D camera.

## Undo { .react }

Every trial has Undo and Redo buttons, Mod+Z, and Shift+Mod+Z or Mod+Y unless its instrument declares `undo: false`.
The trial keeps a weasel `History` ([§2.4](../02-foundations/04-history.md)) of snapshots of `state` and `config`
together, taken on the events in `snapshotOn` (default `['state.change', 'config.change', 'guides.change']`), at
most `maxDepth` (default `50`). A saved history leaves the guide steps out, since guides are not saved.

**Every control edit is a step, and a burst is one.** A settings write continues the last one's step while it is to
the same path, nothing else was recorded since, and either the write is a draft or it lands within 500 ms of the last
(`GESTURE_MS`); so a slider's drag or a run of keystrokes is one entry. A gesture that ends where it began takes its
step back. This is the kit's convention for every lab: each edit its controls make is an undo step.

| Name | Meaning |
|---|---|
| `useTrialHistory(source)` | Hands the trial a history of the instrument's own. While mounted, Undo, Redo, and their keys step it, settings writes are recorded onto it, and the trial stops snapshotting `state`. `null` hands nothing over. In a lab with no trials it goes to the lab's Undo and Redo; elsewhere it does nothing. |
| `TrialHistorySource` | Required: `canUndo`, `canRedo`, `undo`, `redo`, `subscribe`, `record(op, label)`. Optional: `undoStamp` and `redoStamp` (order steps against marks by time), `dropRedo`, `clear` (on Reset or a loaded snapshot), `batch(label, write, { coalesceKey? })` (each settings write and its handlers as one entry), `serialize`, and `restore(data, rebuild)`. |
| `trialHistoryOf(history)` | A weasel `History` as a source: saved and restored with the trial, its entries stamped. |
| `useTrialConfigChange((config, prev) => …)` | Runs inside every settings write, after the value lands and before render, so what it writes onto the handed-over history joins that write's entry. Undo, redo, Reset, and a loaded record do not run it. |
| `useUndoKeys(history)` | Binds the undo chords to a history for a lab laid out without `<Lab>`. A chord with nothing to step is left to the page. |

## Persistence

With a `storageKey`, a lab's trials, snapshots, layout, and mode survive a reload and stay in step across tabs. It
persists to IndexedDB (database `'labkit'`, `labIndexedDbAdapter`), or to localStorage with a warning where IndexedDB
will not open; `storage` names another `StorageAdapter` (`localStorageAdapter`, `sessionStorageAdapter`,
`urlHashAdapter`, `createMemoryAdapter`, `noneAdapter`, or one of the app's), as
[§2.6](../02-foundations/06-storage.md) describes. Without `storageKey` nothing persists. The stored document is at
version `CURRENT_DOCUMENT_VERSION` (`5`); one that fails to migrate is set aside under `quarantineKey(storageKey)`.

| Name | Meaning |
|---|---|
| `usePersistedState(name, initial, { scope? })` | `useState` whose value survives a reload. `scope` `'trial'` (the default inside a trial; closing the trial deletes it) or `'lab'`. Plain `useState` with no `<Lab>`, `SingletonExperimentProvider`, or `<Persistence>` above, or a null `name`. Values must be structured-clone values; snapshots do not include them. |
| `useKeptValues({ scope? })` | What `usePersistedState` keeps in the same scope, as it stands when asked: `read(name)`, `set(name, value)`, `subscribe(name, listener)`, and `update(name, next)`, which does nothing where no value is kept. For a callback that can run after its component unmounts or its trial closes. Every component in one scope gets the same object. Null where nothing keeps values. |
| `useTrialId()` | The id of the surrounding trial; throws outside one. |
| `<Persistence storageKey storage? fallback?>` | Records for a page with no lab. Sharing a lab's key shares its lab-scoped values. |
| `SingletonExperimentProvider` (`/state`) | One synthetic trial (`id`, `initialConfig`, `initialState`, `storageKey`), so `useTrialState()` works without `<Lab>`. |
| `useTrialState()` | The surrounding trial's `state`, `config`, and setters; throws outside a lab store and trial. |

| Trial action | Effect |
|---|---|
| Save snapshot (Mod+S, id `snapshot`) | Saves `config`, `state`, auto paths, and the clock's position as a `SavedSnapshot`, named `Snapshot N` unless named. Load snapshot (`snapshot-load`) appears once one exists. |
| Clone (`cloneTrial`) | A deep copy after the original, with a new id and an empty undo history; state goes through `serialize` and `deserialize` where declared. |
| Reset (`resetTrial`) | The instrument's defaults under the seed `addTrial` was given, keeping the id and place; undo starts afresh. The color mode is kept. |
| Close (`closeTrial`) | Refused for the last trial. |

## Pages

A lab served as several pages, each its own document, passes every page's `<Lab>` the same `pages`, each a
`LabPage` (`{ href, label }`). Given two or more, the header's title becomes a menu of the pages, marking the open one
by `path` or the location (`currentPage`, the longest match). A relative `href` resolves against the open page; a
hash route (`#/dev/tools`) names a page on one document. The links drop `.html`, `index.html` linking to `./`. This is
the kit's convention for every lab of more than one page: keep the list in one module every page imports, and never
hand-roll a switcher. `<LabShell pages>` draws the same switcher.

`labRoutes()` from `@weasel-js/labkit/vite` serves those clean URLs in `vite` and `vite preview`: a document request
(a `GET` whose `Sec-Fetch-Dest` is `document`, or whose `Accept` takes `text/html`) for a path naming no file is
rewritten to its `.html` when that exists. Without it, a module whose name matches the page answers instead. A static
host must map `/snap` to `snap.html` itself.

`labStale()`, from the same entry, keeps a lab on screen through an edit Vite can't hot-swap, such as one to an
instrument's file: the lab shows a toast, "New version available", with a Reload button, and its clocks and views go on
until that is pressed. Styles and components still update in place. A page with no lab on it, a lab held `still`, an
edit to an HTML page, and a server restart reload as before.

## Presenting { .react }

`<Lab present>`, or `?present` in the URL, shows one trial and nothing else: no lab chrome, no trial chrome, a
transparent ground. It is CSS over the one tree, so nothing remounts and a canvas keeps its context.

| Name | Meaning |
|---|---|
| `seed` | `PresentationSeed`: `{ instrument?, config?, state?, view? }`, what the presented trial opens on (default: the first of `opening`). A stored lab presents from its own records under `storageKey + ':present'`; a changed seed replaces the stored trial. |
| `usePresentation()` | `{ active, enter, exit }`. `enter` presents the focused trial; Escape exits only a presentation `enter` started. Throws outside `<Lab>`. A view placed by the viewport's size is refitted on entering and given back on leaving. |
| `transport` | Default `true`: play controls over a presented trial with a clock (play and pause, speed, loop, and for a seekable clock with a duration a scrub bar and reverse). Space, the arrows, Home and End, R, and `<` and `>` drive them; an ended run replays after 3 s until touched. `{ minWidth }` (default 480 px) hides them in a narrower box; `formatRate` formats a speed. `false` leaves them off. |
| `messages` | Default `true`. `{ name, origins }` names the lab and limits the origins it hears and posts to; `false` turns the channel off. |
| `still` | `true`, or a time in ms (`?still`, `?still=1200`): every clock paused there, no play controls, no storage read or written. The root gains `lk-lab--still-ready` once painted. A clock that is not seekable is run forward `step` ms a frame when it declares a `step`. |

A host page posts a `PresentationCommand` to the lab's window: `{ type: 'labkit:play' }` (an ended run starts over),
`'labkit:pause'`, `{ type: 'labkit:seek', time }` (shown ms, on a seekable clock), and `'labkit:query'`, each with
`lab` to address one named lab. The lab posts a `PresentationState` (`{ type: 'labkit:state', lab?, clock, playing,
ended, time, duration, rate, seekable }`) to the window around it as it starts presenting, on every play, pause, seek,
speed, loop, and end change, and when asked; never per frame. A message sent before the first `labkit:state` is not
seen.

## Camera gestures

`CameraGestures` says what a trial's camera takes; whatever it leaves reaches the page. `<Lab gestures>` overrides
an instrument's `canvas.gestures`, `stage.gestures`, or `orbit.gestures` key by key, and `orbit.fixed` binds none.

| Key | Default | Meaning |
|---|---|---|
| `drag` | `true` | Pans a 2D camera; turns an orbit, and pans its target with Shift. |
| `wheel` | `'plain'` | Zooms or dollies about the pointer: `'mod'` only with Cmd or Ctrl, `false` never. |
| `pinch` | `true` | `'trackpad'` or `'touch'` only, `false` neither. |
| `tap` | `true` | A press released without dragging reports where it landed, to a canvas instrument's `onTap(world, ctx)`. 2D only. |
| `home` | `true` for an orbit, else `false` | A double click returns the camera to where it opened. |

The camera's element sets `touch-action` from these: none while a finger drags the camera, scroll while one finger
scrolls the page and two pinch the camera. Gestures and bindings are [§5.1](../05-input/01-gestures.md) and
[§5.5](../05-input/05-bindings.md); the cameras run on weasel's dispatcher ([§5.6](../05-input/06-the-dispatcher.md)).

## Annotations

`annotations` names regions of the instrument that accept **marks**: strokes, lines, arrows, rectangles, ellipses,
and text. labkit supplies the tool palette, an overlay per target, a Marks panel, undo, persistence, and an Export
button.

| `AnnotationsCapability` | Meaning |
|---|---|
| `targets(state, config, trial)` | Required. Called for each trial, on every render of it and whenever the store reads its targets. Declare each target from the first render, its `ref` empty and `content` 0 by 0 if not yet measured. `perTrial(make)` gives `render` and `targets` one ref per mounted trial. |
| `tools` | Which `AnnotationToolId`s the shared rail offers; unset asks for all. |
| `meaning.statuses` | `{ id, label, color? }[]`: what a mark may be labeled; the mark follows the status's color. |
| `storage` | `{ load, save }`, keeping marks in the instrument's own format; labkit then never writes its slot. |
| `onCapture(result)` | Fires after every export. |
| `selection` | `'exclusive'` (default) or `'per-target'`. |

A target (`AnnotationTarget`) has `id`, `ref`, `content` (CSS px at zoom 1), `positionDependsOn`, `positionValues`, `base()` (the picture
an export draws marks over: SVG markup, an image `src`, or a canvas), and `view` or `shown`. An instrument that
declares `canvas` names its own canvas with a `CanvasAnnotationTarget`: `id`, `canvas` (the world rect that stands
as the content box), and `ground` (a color an export lays under the layers). labkit supplies the element, the camera,
and a base that draws the shown layers over that rect. A mark's position is
stored as fractions of `content`, so it stays on its feature at any size. **Staleness:** labkit snapshots the
`positionDependsOn` config values beside each mark, with the target's `positionValues` (anything else that moves the
picture, such as parts of the state, by name), and a mark whose values have changed draws dashed and reports
`isStale`.

`useAnnotations()` reaches the store from `render` or chrome and re-renders on change. Its API holds `query`, `get`,
`hitTest`, `within`, `isStale`, `selection` and `setSelection`, `add`, `update`, `setMeta`, `remove`, `undo`, `redo`,
and `capture(target, { format: 'png' | 'svg', scale })` (default `png` at `2`), which resolves a Blob with the marks
drawn on the base; from an SVG base, `svg` stays vector. The pieces are exported for a host assembling its own:
`createMarkStore`, `AnnotationOverlay`, `AnnotationTargets`, `MarkList`, `ExportMenu`, `ANNOTATION_TOOLS`, and
`capturePlan`.

## A scene in a trial { .react }

An instrument whose subject is an editable weasel scene renders a `<TrialSceneCanvas>` and declares no `canvas` or
`stage`. The trial then runs no camera, so every gesture over the canvas is the scene's.

| Name | Meaning |
|---|---|
| `useTrialScene(ctx, create)` | The live scene, built once per trial and kept in step with `state.scene` (`SceneTrialState`). Every edit its history records is written back; Reset, Clone, a snapshot, or a reload loads into the same `Scene`. `create` builds what a fresh or reset trial opens on. |
| `<TrialSceneCanvas>` | `SceneCanvas`'s props less `width`, `height`, and `scene`, plus `scene`, `trial` (`ctx.trial`), `history` (default `true`), and `rulers`. |
| `useTrialSceneReset(scene, onReset)` | Runs after each Reset loads, for state kept beside the scene. |
| `useSceneToolSlot` | Keeps a canvas's tools and the trial's tool slot in step; `<TrialSceneCanvas>` calls it. |

`<TrialSceneCanvas>` hands the trial the scene's history, so Undo steps `scene.undo()`, settings changes land on the
scene's history, and one undo order covers both. A `tools` capability whose ids are the canvas's tool ids makes the
trial's palette the canvas's tool slot both ways, and the rail shows the scene's live keys. Modes go in as `modes` on
any `SceneCanvas`, the registry held in state so each trial has its own. The trial mounts the kit's providers isolated
per trial, so no `WeaselProvider` is needed.

## Chrome

A trial has six regions (`TrialRegion`): `titlebar`, `toolbar`, `palette`, `sidebar`, `viewport`, and `status`. A
`TrialContribution` names one with an `id` and either an `item` the region lays out (`ToolbarItem`, a
`ToolbarMenuItem`, a `RailItem`, a `SidebarSection`, a `ViewportControl`, a `StatusReadout`) or a `render(ctx)` that
draws its own content in place of the one the region draws from an item. Either way, `group`, `start`, and `end`
place it. `<Lab chrome>` applies to every trial, after the
instrument's own `chrome`. A lab's own regions (`LabRegion`: `header`, `palette`, `sidebar`, `aside`, `footer`,
`overlay`) take `LabContribution`s through `labChrome`.

| Prop | Meaning |
|---|---|
| `suppress` | Drops built-ins by id, their shortcuts with them (with `snapshot` gone, Mod+S is the browser's). Throws on an id that is not there. |
| `hide` | Drops the buttons and keeps what they bind: `['undo', 'redo']` leaves Mod+Z stepping the trial. Throws likewise. |
| `sidebar` | `'dock'` (default), or `'float'`: sections in a panel over the body, opened from a toggle (`panel`) in the title bar. |
| `header` | `false` drops the header, the menu bar, the zoom keys, and the children that would go in the header. |
| `menus`, `menuBar` | Menus between the built-in Lab and View; a key `lab` or `view` adds to that menu. `menuBar={false}` drops the bar. |
| `contextMenus` | `MenuDef`s a right-click, Shift+F10, or the ContextMenu key opens over a trial's camera. |
| `addTrial`, `zoom`, `shortcuts` | Each default `true`: the add-trial control, the zoom controls on Mod+=, Mod+-, and Mod+0, and the shortcut sheet on Shift+/. |

Built-in ids: `undo`, `redo`, `mode`, `loupe`, `eyedropper`, `picked-color`, `guides`, `zoom-out`, `zoom-in`,
`actual-size`, `zoom-control`, `scale`, `fps`, `export`, `marks`, `settings`, `panel`, and the title bar's `expand`,
`clone`, `reset`, `copy-settings`, `snapshot`, `snapshot-load`, and `close`. Those in `TRANSIENT_BUILTINS` come and go
with runtime state; a contribution of the app's under one of those ids throws.

**Color mode per trial.** A trial whose instrument draws no `canvas` or `stage` gets a mode switch (`mode`) after Undo
and Redo. Its content draws in that mode while the lab's chrome keeps the lab's; Auto follows the lab. Clone and Reset
keep it, and switching never remounts the instrument.

A sidebar section can be torn out into a tile or a floating panel, the trial still rendering into it:
`SidebarSection.undockable` (default on) and `undockAs` (`'tile'` default), and `undockPanel` and `dockPanel`.

## The loupe and eyedropper

Every `<Lab>` mounts `LOUPE_FULL` over its body, and while it does each trial's toolbar carries a Loupe toggle
(`loupe`), an Eyedropper toggle (`eyedropper`), and the picked color (`picked-color`). Alt+L then L, or F2 held, opens
a lens too. A lens shows a live copy of the trial's DOM unless the trial says otherwise: a `<CanvasStack>` declares
itself, and `<LensRegion>` declares DOM drawn again (`render`), a bare core scene (`sceneView`), or a canvas labkit
did not create (`source`), the last being what the eyedropper samples. `createFullLoupe(props)` passes options;
`loupe={LOUPE_LITE}` mounts one hover lens and never loads the full loupe; `loupe={false}` mounts none, as a lab with
its own `<LensOverlay>` needs. `labkitKitSettingsSchema` adds the kit setting `loupe.wheelRate`. The lens models are
[§11.8](../11-app-chrome/08-the-loupe.md#labkits-lenses).

## Theming

labkit ships `interstellarTheme`, a cosmic dark over weasel's own light mode, as a theme value
([§11.3](../11-app-chrome/03-themes.md)), not a stylesheet. `<Lab>` and `<LabShell>` apply it at `mode` (`'auto'`,
`'light'`, or `'dark'`) and `density` (`'comfortable'` by default; `'roomy'` for a lab that is the whole app). `theme`
replaces it; extend it to keep the look. `nebula` colors the dark backdrop's blobs. Style other surfaces against the
`--wzl-*` tokens; `lk-*` class names are not public API, and every component takes a `className`.

## Without the runtime, and driving your own renderer

The presentational pieces work with no `<Lab>`: `<LabShell>` (a titled page frame), `<Workspace>` (a tile grid with
`ids`, `resizable`, `reorderable` and `onReorder`, `lightbox`, and `expandOnDoubleClick`), `<TileGrip>`, `<Lightbox>`,
`<PersistedFloatingPanel>`, and the re-exported ui rows. `<Trial>` is not: it reads the lab store and throws without
one.

The renderer is the instrument's. `CanvasStack` draws 2D layers. For three.js or raw WebGL, `/surface` gives rects
and dirtiness while the instrument keeps the GL: `useSurfaceTile(id)` publishes an element's rect under
`useTileId(id)` (`<trial>/<id>` inside a trial), `useTiledSurface({ onFrame })` runs once per frame with dirty tiles,
and `toDeviceRect` converts to device pixels. `packages/labkit/src/surface/AGENTS.md` holds the contract.
`/weasel-canvas` passes through core's detached scene view and the minimap.

## Devtools in a lab

In a development build every canvas in the lab registers with the devtools hook under its trial's title, through
`ShellDevtools` from `@weasel-js/devtools/mount`. `<Lab devtools={false}>` withholds it, `true` keeps it in
production, and a `devtools` entry provided above the lab (`devtoolsOff` among them) decides when the prop is absent.

## What needs React and a DOM

Every entry point but `/vite` and `/theme` loads React and expects a browser: the package's components, hooks, and
contexts are React throughout, and its root imports `@weasel-js/core`'s, which needs React too. Some functions call no
React and take plain data: `f` and the node classes, the config path helpers, `addTrial` and the other trial ops,
`packLink` and `unpackLink`, `isStale`, and `createMarkStore`. `/theme` needs only `@weasel-js/theme`. `/vite` runs in
Node, under Vite.

## Read from

`packages/labkit/package.json`, `README.md`, `docs/guides/1-recipes.md` (titles), and `docs/guides/2-agents.md`; in
`packages/labkit/src/`: `index.ts`, `instrument/types.ts`, `instrument/defineInstrument.ts`, `lab/index.ts`,
`lab/labProps.ts`, `lab/openLab.ts`, `lab/presentation.tsx`, `lab/presentationMessages.ts`, `lab/still.ts`,
`lab/LabSwitcher.tsx`, `lab/LabShell.tsx`, `lab/Lab.tsx`, `lab/snapshotCommands.ts`, `lab/Workspace.tsx`,
`config/index.ts`, `config/builder.ts`, `config/baseNode.ts`, `config/numberNode.ts`, `config/compound.ts`,
`controls/index.ts`, `controls/ControlPanel.tsx`, `canvas/index.ts`, `canvas/cameraGestures.ts`,
`canvas/CanvasStack.tsx`, `trial/index.ts`, `trial/trialHistory.ts`, `trial/trialHistoryOf.ts`,
`trial/trialConfigChange.ts`, `trial/useConfigWrites.ts`, `trial/useWriteGestures.ts`, `trial/writeGesture.ts`,
`trial/useTrialSnapshot.ts`, `trial/trialOps.ts`, `trial/homeView.ts`, `trial/useTrialContributions.ts`,
`undo/index.ts`, `undo/useUndoKeys.ts`, `state/index.ts`, `state/usePersistedState.ts`, `state/useKeptValues.ts`, `state/storedValue.ts`, `state/Persistence.tsx`,
`state/SingletonExperiment.tsx`, `state/useTrialState.ts`, `state/labStorage.ts`, `state/document.ts`,
`state/types.ts`, `scene/index.ts`, `scene/TrialSceneCanvas.tsx`, `scene/useTrialScene.ts`,
`scene/useTrialSceneReset.ts`, `scene/useSceneToolSlot.ts`, `chrome/index.ts`, `chrome/types.ts`,
`chrome/labTypes.ts`, `chrome/builtins.tsx`, `chrome/trialActions.tsx`, `annotations/types.ts`, `clock/index.ts`,
`clock/trialClock.ts`, `clock/hooks.ts`, `job/index.ts`, `job/types.ts`, `dragdrop/index.ts`,
`dragdrop/DragDropRuntime.tsx`, `tools/types.ts`, `rulers/types.ts`, `loupe/index.ts`, `loupe/presets.tsx`,
`loupe/lite/index.ts`, `loupe/lite/LabLiteLoupe.tsx`, `loupe/regions/LensRegion.tsx`, `loupe/lens/lensActionDefs.ts`,
`theme/index.ts`, `theme/interstellar.ts`, `passthrough/weasel-canvas.ts`, `link/index.ts`, `link/link.ts`,
`link/useHashLink.ts`, `overview/index.ts`, `overview/TrialOverview.tsx`, `primitives/index.ts`, `surface/index.ts`,
`surface/useSurfaceTile.ts`, `surface/useTiledSurface.ts`, `vite/index.ts`, `vite/labRoutes.ts`, `vite/labStale.ts`, and `kitSettings.ts`;
and `packages/clock/src/types.ts` (`ClockSpec`'s fields) (2026-12-13).

Not yet covered here, and still to be read from the source: the clock hooks in full (`useTrialClock`,
`useClockFrame`, `useTrialClockHandle`, `useTrialMix`, `HeldClock`, `TrialTransport`'s props); `ControlMatrix` and
`inDialog`; `CanvasStack`'s and `Stage`'s props in full and `useLayerScheduler`; `<TrialOverview>`'s props;
`useHashLink`'s options and `LinkSpec`; `useJob` outside a trial; the drag-drop runtime's props; the lab store
(`createLabStore`, `LabStoreState`, `TrialRecord` in full, migrations); `LabShell`'s and `Workspace`'s props in full
(`layout`, `panels`, `gap`); `LabContribution`'s items and `LabChromeContext`; the lens overlay's own exports under
`/loupe`; and the surface's `SurfaceFrame`, `SurfaceLayer`, and its traps.
