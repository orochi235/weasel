# 50. Devtools, debugging, and tests

When a press does the wrong thing, the question is which part of the engine decided it: the dispatcher's ranking, an
action's refusal, a hit region, or the document it acted on. This chapter covers what the engine keeps for answering
that: the dispatch trace, the devtools panel that reads it from outside the page's code, and the debug overlay drawn
over the canvas. Then **recorded input**, a session's input saved so it can be dispatched at a canvas again, and
testing an app built on the engine, with what a benchmark keeps. The example is a side example, off the line of Stoat:
Stoat's first document on one canvas, with a bar that records the canvas's input and replays it over a fresh copy of
the document the recording began on.

```weasel-embed
chapter: 50
width: 832
height: 410
```

Press Record, drag Start down, drag Done to the right, and press Stop: Events counts each event as it is recorded,
a press, every move, and a release for each drag. Press Replay. The document goes back to the way it was when you
pressed Record, so the boxes jump home and the History list empties; then, after the same pause you left before
your first drag, the boxes move again as you moved them, and History gains one entry for each drag. Check A frame
per event and replay again: the same drags, one event a frame, with no pauses. Check Debug overlay: every node's
bounds are outlined, and as you press and drag, the regions the engine tested for a hit are drawn dashed.

## The dispatch trace

Chapter 13's log printed the canvas's **dispatch trace**: one `DispatchRecord` per input the dispatcher resolved,
holding every binding that matched, the ones a filter dropped, the survivors ranked, what the walk did with each, and
what fired. What gets a record is narrower than every event:

| Input | Recorded |
|---|---|
| A press, click, key, wheel, or pinch that no gesture in flight takes | One record, once routing settles |
| A drag whose action passed it on (Chapter 14) | One more record of the press, walked again |
| A move, release, or key release continuing a gesture, and a hover | Nothing |
| A change of mode, such as path edit opening | A `ModeSwitchLogEntry`, through `recordModeSwitch` |

The trace is a `TraceRing` of the last 200 entries. It records in a development build, and in a production build only
while something holds a `watch()` on it, as Chapter 13's log did. A reader asks for the entries after a cursor with
`since(cursor)`; one that falls more than 200 behind loses the gap without being told.

The trace also answers what a press would do before it happens. While the pointer rests on the canvas with nothing in
flight, the dispatcher offers the trace a function that builds the record a press there would make, and `live()` runs
it on each read, returning a record marked `predicted: true`, or `null` off the canvas and while a gesture runs. It is
`explain` (Chapter 13) at the pointer, with the same limit: an action that would decline once started still shows as
the one that would fire.

Two more rings sit beside it. The **coordinate trace** keeps one entry per conversion of a client point to a world
point, with the canvas's rect and view at that moment, for reconciling where the pointer was with where the engine
thought it was; the `inspection` dep makes it on the first `coords()` call. **History steps** are one record per
change to the scene's undo stack, which devtools keeps from `History.observe` on a canvas it inspects.
[Traces](reference/14-tooling/02-traces.md) has every field of all three.

## The devtools panel

**Devtools** reads the canvases on a page from a panel outside them. Its page side is a **hook** published on
`window.__weaselDevtools__`, holding one root for each `<SceneCanvas>` that takes the `devtools` contribution
(Chapter 17); a root reads the canvas through its `inspection` dep, as Chapter 49's inspector did. Its panel side is
`DevtoolsPanel`, which talks to the hook over a **transport** carrying plain-data messages.

A canvas joins through its `ambient` list, or every canvas under a provider through
`<AmbientContributionsProvider>`. `devtools`, from `@weasel-js/devtools/hook`, attaches at once; `lazyDevtools`, from
`@weasel-js/devtools/mount`, imports the hook only when a canvas attaches, so a bundle that never turns it on carries
none of it. `DEV_DEVTOOLS` is `[lazyDevtools]` in a development build and empty in a production one. Chapter 32's
editor shell, Chapter 33's labs, and Chapter 35's forge wrap their canvases in `ShellDevtools`, which provides it in a
development build; their `devtools` prop set to `true` turns it on in production too, and `false` keeps it off.

The panel is hosted in one of three places:

| Where | How |
|---|---|
| In the page | `<DevtoolsPanel transport={createInPagePanelTransport()} />`, with `@weasel-js/devtools/style.css` imported. The panel fills its container. |
| A script sharing the page's window, such as a content script | `createWindowPanelTransport` from `@weasel-js/devtools/protocol`, over `window.postMessage`. That entry loads neither React nor core. |
| In the browser's own devtools | The browser extension in the weasel repository (`apps/devtools-extension`), for Chrome and Firefox, which relays the same messages. It is not published. |

| Tab | Shows | Steers |
|---|---|---|
| Scene | The node tree a level at a time, and the picked node's pose and data | Selects the picked node; hovering a row outlines its node |
| State | Selection, view, active tool, the overlay's flags, and the test hook's probes | The active tool, and each overlay flag |
| Registry | The canvas's tools, actions, and deps under a name filter, each with its bindings | |
| Dispatch | The dispatch trace, each record drawn as a diagram of its stages, the live prediction, and the coordinate trace behind a switch | |
| History | Each history step with its ops, and where the stack stands | |
| Frame | The last paint's CPU time and draw calls, overall and per render layer, while the `fps` flag is on | The `fps` flag |

The panel never edits a document: what it may change is the selection, the active tool, and the debug overlay's flags.
In a production build, a canvas that took the contribution still records nothing until a panel connects, since the
panel holds a `watch()` on each ring from its first message to its last.
[Devtools](reference/14-tooling/01-devtools.md) has the protocol, the client without React, and the toolkit views.

## The debug overlay

The **debug overlay** draws, over the canvas, what the engine computed while it drew: the regions a press tested,
each node's bounds, handles, origins, snap candidates, the render layers, and what a paint cost. It is turned on by
`<SceneCanvas debug>`, with a flag for each feature. The example's switch hands the canvas this config, and `false`
while it is off:

```tsx
--8<-- "stoat/src/steps/50-replay/Replay.tsx:debug-overlay"
```

With the prop absent, the canvas reads the page's URL, so `?debug=hitboxes,bounds` turns those two on, and
`?debug=all` every feature; `false` keeps it off whatever the URL says. While it is on, the canvas builds a **sink**
that hit-testers, painters, and snapping push records into as they run, and a screen-space layer at the top of the
stack paints them. An action reaches the sink through the `debug` dep, and anything outside the canvas through
`getDebug()` on its handle. `renderDebugSnapshot` rasterizes the canvas and its overlay into one image for a bug
report. Devtools' State tab lays its flags over the canvas's own through the `inspection` dep's `setDebugOverride`,
and takes them away when the panel closes.

Three smaller aids sit beside the overlay. The props `cursorCoordsHud`, `pickHud`, and `modalityHud` pin a readout to
the canvas's corner: the pointer's client and world points, every id under it, and the mode and active tool.
`dlog(namespace, ...args)` writes to the console only when `localStorage`'s `weasel.debug` key names the namespace,
or holds `*`; the kit's own namespaces include `tools`, `selection`, and `history`, and the key is read once per page.
`VERSION` is the core version a build was compiled from, and `isDev()` answers whether it is a development build.
[The debug overlay](reference/04-drawing/13-the-debug-overlay.md) lists the flags and the sink, and
[Debugging aids](reference/14-tooling/03-debugging-aids.md) the rest.

## Recorded input

A history entry (Chapter 7) is what an edit changed. **Recorded input** is what a person did: the pointer, wheel, and
key events a canvas heard, from `@weasel-js/replay`. Replaying it builds the same DOM events again and dispatches them
at the canvas, so the dispatcher, the bindings, the tools, and the actions all run again. That is what reproduces a
bug in the input path, where replaying edits would skip the code that went wrong.

`createInputRecorder({ canvas, surface })` hears input between `start()` and `stop()`. `canvas` is the element an
event is classified against, and `surface` is where pointer and wheel input is heard; given the canvas for both, a
press on the app's chrome is left out. The example's recorder starts and stops like this:

```ts
--8<-- "stoat/src/steps/50-replay/recording.ts:record"
```

The events are handed over at `stop()`. Until then the recorder answers how many it holds, `eventCount()`, and tells a
subscriber as that changes, which is what Events reads while a recording runs:

```ts
--8<-- "stoat/src/steps/50-replay/recording.ts:live-count"
```

`start` takes a **baseline**: the state the recording replays from. The recorder never reads it; the host makes it
and the host restores it. Stoat's is everything its input is read against: the document and its undo history,
encoded as Chapter 11's saves are, the group entered in it, what Transform Again would repeat, what is selected, the
camera, and the active tool. Each is a part in one table, which taking a baseline and restoring one both walk, so no
part can be recorded without being put back:

```ts
--8<-- "stoat/src/steps/50-replay/baseline.ts:baseline-of"
```

`stop()` answers a `Recording`, plain data that survives `JSON.stringify`:

| Field | Holds |
|---|---|
| `version`, `startedAt`, `profile` | `1`, when `start()` ran, and which moves were kept |
| `viewport`, `origin` | The window's size, and the canvas's corner in it, at `start()` |
| `scene` | The baseline, or `null` when `start` was given none |
| `events` | Each event in order: its `type`, its time `t` in ms since `start()`, its `target` (`'canvas'`, `'document'`, or `'other'`), and the fields needed to fire it again, such as its client point, buttons, key, a bitmask `m` of modifiers, and a paste's clipboard |

A **profile** says which pointer moves are kept: `'gesture-only'`, the default, keeps a pointer's moves between its
press and its release; `'full'` keeps hovers too; `'events-only'` keeps none. Moves are also throttled to one each 16
ms per pointer, which the example turns off with `throttleMs: 0`. Keys the dispatcher would ignore, such as typing in
a text field, are left out. A paste the canvas took is kept with its clipboard, copied while the paste runs, since a
replayed Cmd+V is synthetic and the browser fires no paste for it; a pasted image's bytes go into the saved file. `serializeRecording` writes a recording to a gzipped Blob, and `deserializeRecording`
reads one back, rejecting a file that is not a recording.

`replayRecording(recording, { canvas, mode, beforeFirstEvent, onEvent, signal })` plays it. `mode: 'realtime'`, the
default, dispatches each event at its recorded time after the start; `'flush'` dispatches one event a frame, so
effects and the canvas's paints run between them and no wait depends on a clock; each event still carries its recorded
spacing as its `timeStamp`, so two clicks recorded a second apart do not become a double-click. Events carry client pixels, moved by
however far the canvas's corner has moved since `origin`, never world points, so a recording plays as it was made only
over its own baseline. Restoring it is the host's job, in `beforeFirstEvent`:

```ts
--8<-- "stoat/src/steps/50-replay/baseline.ts:restore-baseline"
```

`loadState` loads the document in place, as Chapter 11's Open did, and `restorePairedHistory` puts back the history
saved with it, so a recorded Undo finds its entry. Two parts live beside the scene, so a load leaves them as they were
unless the restore puts them back: the entered group, the store `useEnteredGroup(scene)` shares with the canvas, where
a press moves a child rather than taking its group; and Transform Again's memory, which core's `readTransformMemory`
reads whole and `writeTransformMemory` puts back, the ids it left selected included, since a move of a duplicate's
copies folds into it. A baseline that lacks a part keeps what the host has. However the replay ends, finished or stopped through `signal`,
it then cancels every press and releases every key it still holds, so the next real press does not land inside a
replayed drag. Until then it holds live input off the canvas, so a press, a wheel, or a Delete made while it plays
cannot change the document under it; a key on a focused control still works, which is how Stop replay is pressed from
the keyboard, and the example's history is held for the same reason.

The package also offers this ready-made. `createRecordingSession(host, { recordKey })` ties a recorder and replay
to one canvas and to an app's `snapshot`, `restore`, `save`, and `pick`, which move recordings as files
(`throttleMs` is an option there too), and `createRecordingContribution(session)`, from `@weasel-js/replay/canvas`,
turns the session into a contribution with Record and Play actions. WeaselDraw, which Chapter 52 reads, records
that way, bound to F9. The example builds its own from the recorder and `replayRecording`, to keep a recording in
memory. [Recorded input](reference/09-data-in-and-out/09-recorded-input.md) has the session's contract.

## Testing

### Driving a canvas from a test

Every step since Chapter 2 has a test, and they share one shape: mount the app, wait with `expect.poll` until the
canvas has painted, dispatch `PointerEvent`s at the canvas at points worked out from its rect and its view, then read
what changed, as pixels or from the scene. The engine adds a few seams to that:

- **Test seams.** A package that keeps state at module level, such as a registry or a cache, exports a way to put
  it back from a `/test-seams` subpath: `_reset…ForTests()` restores it, and `__set…ForTests(fn)` replaces a step a
  test environment lacks, such as `editing`'s image measurer. core's adds fixtures and drivers, such as
  `stubDepsForTests` for the deps an action reads and `driveForTests` for running a press, moves, and a release
  through an ongoing action with no canvas at all. A seam is never app surface (Chapter 48).
- **Registering an action.** `RegisterAction` and `RegisterActions`, from
  `@weasel-js/routing/testing/registerAction`, register actions while mounted and render nothing.
- **Recordings as fixtures.** A recording made in code and replayed with `mode: 'flush'` drives every layer from the
  DOM event down, with no wait on a clock, which is what the example's test does.
- **The test hook.** In a development build, a page opened with `?test=1` answers `window.__weaselTest` for a test
  driving it from outside, such as a Playwright spec: `ready`, `getScene()`, `getSelection()`, `getView()`,
  `getActiveToolId()`, and the **probes** a page registers with `registerProbe(name, fn)`, which devtools' State tab
  shows too.

The steps' tests also use helpers from this repository that no package publishes, under `@weasel-js/<pkg>/testing/`:
`pixelAt` from core's `canvasPixels`, among others. An app outside the repository copies what it needs.

### What needs a real browser

| Needs a browser | Runs in jsdom |
|---|---|
| Layout: a box's size, where text sits, whether a container collapsed | Components, hooks, and stores |
| The pixels a canvas painted | The renderer's calls, on the GL recorder |
| WebGL 2 and WebGPU | Actions driven through their deps |
| Real IndexedDB | Scenes, ops, history, and geometry |
| CSS that jsdom does not resolve | Input dispatched as DOM events |
| Pointer capture changing where a `click` lands | |

jsdom passes some things it should not: a container that renders empty passes every jsdom test, and an API that
exists and does nothing, such as `setPointerCapture`, makes a test that cannot fail. In this repository a browser test
is a `*.browser.test.tsx` file, which vitest's `browser` project runs in headless Chromium.
[Testing](reference/14-tooling/04-testing.md) has the seams of each package.

### Recording GL instead of drawing

A test of what the renderer did, rather than what it drew, needs no GPU: Chapter 39's `createGLRecorder`, from
`@weasel-js/renderer/testing/glRecorder`, records every call a renderer makes, and `createUploadTracker` reads the
vertices back. It sees calls and never a pixel, so a test of what a person sees reads pixels in a browser.

## Measuring

The engine measures its own costs in a perf suite in its repository, where no benchmark fails a change: each keeps a
record to compare against. A run writes one result holding the commit and whether the tree was dirty, the machine (GL
renderer, CPU, cores, OS, and the load at the start), the parameters, and for each item every metric with its unit
and the per-round samples behind it. `perf:compare` sets two runs side by side and warns when their machines, units,
or parameters differ. Two rules carry over to an app's measurements: compare medians, since garbage collection
inflates the mean, and compare ratios between rows, which survive a change of machine where milliseconds do not.
[Measuring cost](reference/14-tooling/04-testing.md#measuring-cost) has the format.

## The example

The app is a bar over the canvas and the history, with the readout last:

```tsx
--8<-- "stoat/src/steps/50-replay/Replay.tsx:replay-app"
```

Record and Replay are actions (Chapter 9), drawn by step 47's `ActionButton`, so a key or a menu row could run them
too. Each reads the recorder's state, a small store the app reads with `useSyncExternalStore`:

```ts
--8<-- "stoat/src/steps/50-replay/recording.ts:recording-actions"
```

| File | Holds |
|---|---|
| `Replay.tsx` | The theme and the kit's providers, the canvas, the bar and its switches, the history, and the readout. |
| `recording.ts` | The recorder: one recording at a time, its replay, and the Record and Replay actions. |
| `baseline.ts` | What a recording is made on, taking and restoring a baseline, and replaying a recording over it. |
| `Replay.css` | The layout, in the theme's tokens. The history's width is the seam's, carried in a custom property. |

From step 47 it imports, unchanged, `createFirstScene` from `document.ts`, `stoatPreset` from `preset.ts`,
`AvoidRouting` from `diagram.ts`, `ActionButton`, `HistoryPanel`, the glyphs from `icons.ts`, and the theme from
`theme.ts`. It hands the canvas `stoatPreset` less its `stoat.menus` contribution: a row chosen in a context menu is
outside the canvas, so a recording would lose it, and with no menus declared a right-click opens none. From step 37
it imports `useSplit`, which fits the history beside the canvas. Record and Replay have no
glyphs, so their buttons show their labels. The history is disabled while a recording or a replay runs, since a
jump made there is no input of the canvas's. A recorder belongs to one document: handed another scene, the app
starts a new one. The recorder hears keys on the whole window, so a key pressed anywhere while recording is part of
the recording. The example leaves out the devtools panel, which needs more room than the frame has, and the
dispatch trace, whose log Chapter 13 showed. It keeps nothing between visits.

## Testing the step

```tsx
--8<-- "stoat/src/steps/50-replay/Replay.browser.test.tsx"
```

The first test builds a recording in code, a drag of Start from its center to half its height below, over the
document as it opens, and replays it a frame per event: Start moves by the drag's distance read off the recording
and divided by the view's scale, and the history holds one entry. The second replays the same recording twice and
finds the same poses both times, with one entry in the history, so the second replay began from the baseline and
not from where the first ended. The third presses Record, drags on the canvas, and finds the readout counting every
event the drag dispatched, before and after pressing Stop. The next five each begin a recording from a state the
replay has to put back: an edit to undo, a box to delete, the select tool, a group entered before Record, and a
nudge that Transform Again repeats though another was made between Stop and Replay. The next finds that a
right-click opens no menu. Two more play live input against a replay: a drag, a wheel, and a Delete made while it
plays change nothing, and Stop replay ends it by click and by key. Two replay pastes: a paste of copied nodes recorded
through the bar, and a pasted image, played from the recording and again from the file it saves as. Then one finds
the history held while a recording runs, and the next hands the example another document and finds only that one
replayed over.
The last sends the seam to each end in a narrow frame and finds the canvas and the history inside it. They run in a
real browser because the canvas paints and hit-tests there.
