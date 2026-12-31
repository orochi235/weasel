# Agent guide

A map of the library so agents can find what they need quickly.

## Where to find things

### Shell and primitives

| Concept | Source |
|---|---|
| `<LabShell>` | `src/lab/LabShell.tsx` |
| `<Workspace>` | `src/lab/Workspace.tsx` |
| `<TileGrip>` | `src/lab/TileGrip.tsx` |
| `<Lightbox>`, `useLightbox`, `useLightboxControl`, `<LightboxLayers>` | `src/lightbox/` |
| The lab body and its shared surface's layers | `src/lab/LabSurface.tsx` |
| Presentation mode: `usePresentation`, `?present`, the seed and its store, the refit and the play controls | `src/lab/presentation.tsx`, `src/lab/openLab.ts`, `src/lab/presentation.less`, `src/lab/PresentedTransport.tsx`, `src/trial/useViewPlacement.ts` |
| A still for a poster (`<Lab still>`, `?still`), and the host page's `postMessage` play and pause | `src/lab/still.ts`, `src/lab/presentationMessages.ts`, `src/clock/transportHold.ts` |
| `<PersistedFloatingPanel>` (ui's `<FloatingPanel>`, remembered) | `src/primitives/PersistedFloatingPanel.tsx` |
| Element defaults, in `:where()` | `src/theme/base.less` |
| The `interstellar` theme value | `src/theme/interstellar.ts` |
| Class-prefix enforcement | `scripts/check-class-prefix.ts` |

### State runtime

| Concept | Source |
|---|---|
| Zustand store factory | `src/state/store.ts` |
| Storage adapters (IndexedDB, local, session, URL hash, memory, none) | `@weasel-js/storage` (`packages/storage/src`) |
| Record cache: debounced writes, other writers, conflicts | `@weasel-js/storage` (`packages/storage/src/records.ts`) |
| labkit's `'labkit'` IndexedDB database and `defaultStorage` | `src/state/labStorage.ts` |
| Record names, and a document split into records | `src/state/labRecords.ts` |
| Opening a stored lab; store ↔ records binding | `src/state/openLabStore.ts` |
| `usePersistedState`, `<Persistence>` | `src/state/usePersistedState.ts`, `src/state/Persistence.tsx` |
| State / trial types | `src/state/types.ts` |
| Store + trial-id React contexts | `src/state/context.tsx` |
| Versioned lab document + migrations | `src/state/document.ts` |

### Instruments and config

| Concept | Source |
|---|---|
| `defineInstrument()` | `src/instrument/defineInstrument.ts` |
| Capability types (`Instrument`, `RenderContext`, ...) | `src/instrument/types.ts` |
| Config builder (`f.schema`, `f.number`, ...) | `src/config/builder.ts` |
| Rule chain + labkit's own inference | `src/config/rules.ts` |
| Schema -> `@weasel-js/prefs` `PrefGroup` | `src/config/resolve.ts` |
| Config paths (read, write, fill defaults) | `src/config/path.ts` |
| `<ControlPanel>` (renders a resolved schema) | `src/controls/ControlPanel.tsx` |

### Lab / trial runtime

| Concept | Source |
|---|---|
| `<Lab>` (top-level entry) | `src/lab/Lab.tsx` |
| `LabContext` (instrument/trial ops) | `src/lab/LabContext.ts` |
| `<Trial>` | `src/trial/Trial.tsx` |
| `<TrialChrome>` (toolbar + sidebar + statusbar slots) | `src/trial/TrialChrome.tsx` |
| Trial title bar, undocked sections | `src/trial/TrialTitleBar.tsx`, `src/trial/UndockedSections.tsx` |
| Trial ops (add/clone/close/reset) | `src/trial/trialOps.ts` |

### Capabilities

| Concept | Source |
|---|---|
| `<CanvasStack>` (layered canvases + pan/zoom) | `src/canvas/CanvasStack.tsx` |
| `useLayerScheduler` (DPR-aware rAF dirty-flag scheduler) | `src/canvas/useLayerScheduler.ts` |
| Pan, zoom and tap on a trial canvas (weasel's dispatcher) | `src/canvas/CameraInput.tsx` |
| `labScreenToWorld` / `labWorldToScreen` | `src/canvas/canvasCoords.ts` |
| `<LayerList>` (reorder, visibility, locking, renaming, nesting) | `@weasel-js/ui` (re-exported by labkit) |
| Trial state undo (a weasel-history `History` on `TrialRecord.history`, entries from `stateOp`) | `src/trial/Trial.tsx`, `src/undo/stateOp.ts` |
| Trial clock, its registry, the lab's frame loop, `useTrialClock` / `useClockFrame` | `src/clock/` |
| `<Palette>` (drag source) | `src/dragdrop/Palette.tsx` |
| `<DragGhost>` (portal-rendered floater) | `src/dragdrop/DragGhost.tsx` |
| `useDragDrop` + `<DragOverlay>` (drop pipeline) | `src/dragdrop/DragDropRuntime.tsx` |

### Chrome regions

| Concept | Source |
|---|---|
| Region components (`titlebar`/`toolbar`/`palette`/`sidebar`/`viewport`/`status`) | `src/chrome/regions/` |
| Contribution + chrome-context types | `src/chrome/types.ts` |
| Built-in contributions (undo, zoom, export, marks, settings, …) | `src/chrome/builtins.tsx` |
| Merge + `suppress` | `src/chrome/merge.ts` |
| Undocked-panel state (tear a sidebar section into the workspace) | `src/state/undock.ts` |
| Undocked-panel hosts in the grid | `src/lab/panelHost.ts`, `src/lab/Workspace.tsx` |

### Annotations

| Concept | Source |
|---|---|
| Capability, target, store and API types | `src/annotations/types.ts` |
| `createMarkStore` (scene-backed, one scene per target) | `src/annotations/records/store.ts` |
| `useAnnotations` / `useAnnotationsOptional` | `src/annotations/controls/AnnotationsContext.ts` |
| `<AnnotationOverlay>` (weasel tools + selection over a target) | `src/annotations/overlay/AnnotationOverlay.tsx` |
| `<AnnotationTargets>` (mounts one overlay per declared target) | `src/annotations/controls/AnnotationTargets.tsx` |
| Tool palette and weasel-tool mapping | `src/annotations/tools/toolMap.ts` |
| Fraction <-> world conversion | `src/annotations/markModel/frac.ts`, `src/annotations/overlay/view.ts` |
| Staleness against `positionDependsOn` | `src/annotations/markModel/staleness.ts` |
| Undo, routed to weasel history | `src/annotations/records/history.ts` |
| Draw commands, style resolution, SVG nodes | `src/annotations/export/paint.ts`, `drawOne.ts`, `svgNodes.ts` |
| Export (`capture`, `capturePlan`, SVG composition) | `src/annotations/export/capture.ts` |
| `<MarkList>` sidebar panel, `<ExportMenu>` | `src/annotations/controls/MarkList.tsx`, `ExportMenu.tsx` |

## Capability quick reference

An instrument may declare any of these on its `defineInstrument({...})` spec:

| Capability | Adds | Trial effect |
|---|---|---|
| `canvas` | Layered `<canvas>` stack with pan/zoom | `render(ctx)` becomes an unzoomed DOM overlay above the layers |
| `layers` | Layer toggle/reorder UI | Adds `<LayerList>` to sidebar |
| `dragDrop` | Palette + drop pipeline | Adds `<Palette>` to sidebar; pointer drag emits `canvas.itemAdded` |
| `annotations` | Marks drawn over named regions | Adds the annotation tool palette, an overlay per target, a `Marks` sidebar panel, an `Export` toolbar button, and undo/redo |
| `tools` | Instrument-owned tools | Adds a palette region and a trial tool slot |
| `job` | Async work with progress | Starts on mount, aborts on unmount and key change; renders progress and cancel into the chrome |
| `undo` | Undo/redo, on unless `undo: false` | Wires toolbar buttons and Mod+Z; snapshots `state` and `config` together on `snapshotOn` events (default `state.change`, `config.change`, and `guides.change`), or records settings changes onto a history the instrument hands over with `useTrialHistory` |
| `clock` | Playback time | Gives the trial a `TrialClock` on `ctx.trial.clock`; `timed` layers repaint as it moves |

Capabilities compose: an instrument with `canvas` + `dragDrop` gets both behaviors, and undo, automatically. See `src/trial/Trial.tsx` for the wiring.

## The trial clock

A trial whose instrument declares `clock` owns its playback time: a position,
`elapsed` (ms, counted across passes), moved by a signed `rate` — 0 pauses, a
negative rate plays backward. `pass` and `phase` (0–1 through the pass) derive
from it; `elapsed` itself never wraps. It opens paused (`rate: 0`) at 0 and
plays once (`loop: false`) unless declared otherwise; `start` opens it elsewhere,
`'end'` on the finished run, and Reset returns there.

- **`duration` is writable**, for a run whose length follows its content: a
  write keeps `pass` and `phase`, so the playhead holds its place in the
  content and the pace is whatever the app makes it.
- **`speeds`** are the speeds a transport offers for that clock; the default is
  weasel-ui's `TRANSPORT_RATES`.
- **The lab's clock**: `<Lab clock={…}>` gives the lab one clock of its own, and
  an instrument declaring `clock: 'lab'` plays on it, so every such trial shares
  one time. A trial's Reset leaves it alone, since it is every trial's.

- **Read it** three ways: a canvas layer marked `timed` gets `elapsed`, `pass`
  and `phase` in its draw args and repaints every frame the clock moves; an
  imperative renderer, or text that changes per frame, uses `useClockFrame`;
  anything that controls time uses `useTrialClock()`, which re-renders on rate,
  seek and loop changes only.
- **Reach it from chrome** with `useTrialClock(trialId?)` or
  `useClockFrame(fn, trialId?)`: that trial's, else the one rendered inside,
  else the lab's focused trial's, else the lab's own.
- **Play controls** are `<TrialTransport>` (`src/clock/TrialTransport.tsx`):
  weasel-ui's `<Transport>` over the clock, resolved the same way. The clock
  holds one signed rate, so the speed and direction a pause returns to live in
  the component. Scrub and reverse appear only for a seekable clock with a
  duration, and the scrub bar spans the current pass. `keys` answers Space,
  the arrows, Home/End, R and `<`/`>` on the document while focus is outside a
  field, a control and a canvas; `replay` restarts an
  ended run after a hold until the transport is touched.
- **One frame loop per lab** (`useClockLoop`, behind `useVisibleRaf`) syncs
  every clock that is not inert and sleeps when all are. A clock woken from
  inert only records the time on its first sync, so a pause never arrives as
  one long step.
- **`seekable: false`** is for an instrument whose state is built up by
  running: `seek` throws, and so does a negative rate. Reset still returns it
  to 0. Making such an instrument seekable is blits' job, from a history the
  client supplies — not a labkit checkpoint-and-replay. Scrubbing never
  discards a recorded future. The one place labkit runs such a clock itself is
  a still at a time: with a `step` declared, `useStill` plays it forward that
  many ms a frame, nothing shown, before the still says it is ready.
- **`clock.mix`** is how a blits-driven instrument stays seekable: it is
  handed the trial clock's blits transport and makes its mix there, so the
  mix's time is `elapsed` and the clock's seeks, rate and reverse play move it
  directly. The transport keeps the history, so the mix takes none of its own.
  Under `<HeldClock>` and `<ClockFrames>`, a clock that is not seekable plays
  its mix once and each held time reads it back, so `useTrialMix` there gives a
  mix to read only: `now`, `probe`, `assess`, and `project`. Read it there, not
  from a variable `clock.mix` filled, which holds the run's mix.
- **Named after blits** (`elapsed`, `rate`, `ramp`, `seek`, `sync`, `rebase`,
  `inert`, `onWake`), which is meant to replace weasel's animation engine: in
  its terms a trial clock is an owner whose voices play under it. Keep new
  members in that vocabulary.
- **Persistence**: `TrialRecord.clock` holds a `ClockPosition` — `{ elapsed,
  rate }`, and `duration` once it differs from the declared one — written on
  rate, seek, loop and duration changes, never per frame. The lab's clock keeps
  its own in a lab record.

## Presentation mode

One trial shown without the lab's chrome or its own. The things that are not
visible from the code:

- **It is CSS over one tree, not a second render path.** `.lk-lab--present`
  collapses every element between the lab body and the presented trial
  (`display: contents`) and hides their siblings, so nothing remounts and a
  round trip leaves every canvas and GL context in place. The presented trial
  scopes the shared surface to itself, as the lightbox does.
- **A framed document's root `color-scheme` is reset while presenting.** An
  iframe whose root scheme differs from its embedder's is painted opaque, and
  `tokens.css` sets one on `:root`. The lab root wears `lk-lab--framed` only
  inside a frame, so a lab presenting inline leaves its page's root alone.
- **A lab that starts presenting has its own store** (`storageKey:present`):
  an embed on the lab's origin shares its IndexedDB. The seed's fingerprint
  (`stableStringify`) is kept beside it; a different seed at mount replaces the
  stored trial, an unchanged one keeps the visitor's.
- **Escape only exits a presentation `enter()` started.** A lab mounted
  presenting is an embed, with no workspace a visitor should land in.
- **An embed lays its trials out with no sidebar or aside panes.** A
  `Split` mounts its content only after a `ResizeObserver` has measured it, so
  an embed's trial would arrive in the middle of a delivery and collapse the
  splits above it, a ResizeObserver loop. With nothing to return to, it never
  shows them anyway.
- **Entering refits the view** for the presented box when the instrument's
  `initialView` depends on the size (`trial/useViewPlacement.ts`, the same
  placement the first measurement uses), and leaving restores the tile's view.
  The box is measured in a layout effect, not left to the `ResizeObserver`, so
  a presented box the same size as the tile still refits.
- **The play controls** (`lab/PresentedTransport.tsx`) are a `<TrialTransport>`
  with `keys` and a 3 s `replay`, laid over the bottom of the stage. The
  presented trial is a size container, so `@container (width < 480px)` hides
  them in a narrow embed. `<Lab transport={false}>` leaves them off.
- **The speed a pause comes back to belongs to the clock, not to a transport**
  (`clock/transportHold.ts`), with whether anyone has worked the clock by
  hand. Every `<TrialTransport>` over a clock and the message channel read the
  one store, so a host page's play resumes at the speed the lab's own controls
  were left on, and a host's message stops the replay as a click does.
- **Messages are taken from the window around the lab or the lab's own, and
  no other** (`lab/presentationMessages.ts`): a frame inside an instrument
  cannot work the clock. State goes out to `'*'`, since a lab cannot know its
  embedder's origin; it carries nothing but where the clock stands.
- **A still pauses its clocks as they register, in a layout effect**
  (`lab/still.ts`), which is before the frame loop's first sync, so a clock
  declared playing never advances. It opens unstored whatever `storageKey`
  says. `lk-lab--still-ready` waits for the fonts and then three frames; the
  browser test fails at one.

## When to use what

- One-off lab page with custom rendering? Import primitives directly from `@weasel-js/labkit`.
- Building an instrument? `defineInstrument({...})` and pass it to `<Lab instruments={[...]} />`.
- Adding a new layer type to canvas? Push a `CanvasLayer` into `instrument.canvas.layers`. See `src/canvas/AGENTS.md`.
- Adding undoable actions beyond state changes? Call `ctx.emit('myEvent')` and list `'myEvent'` in `instrument.undo.snapshotOn`.
- Letting users draw on the instrument? Declare `annotations.targets`; read the marks with `useAnnotations()`. See `docs/guides/1-recipes.md`.
- Magnifying an instrument? The default lab loupe already shows it: a `<CanvasStack>` declares itself, and `<LensRegion render>` or `<LensRegion source>` from `@weasel-js/labkit/loupe` declares DOM content or a foreign canvas. Outside a lab, `<LiteLoupe>` from `@weasel-js/labkit/loupe/lite`. A lab that mounts its own `<LensOverlay>` passes `loupe={false}`. See `src/loupe/AGENTS.md`.
- Adding a button or a panel to the trial? A `TrialContribution` on `instrument.chrome` or `<Lab chrome>` — not a fork of the region components.

### Property UI

| Concept | Source |
|---|---|
| `<PropertyGroup>` (subpanel grouping with `hidden`) | `@weasel-js/ui` (re-exported by labkit) |
| `<CurveField>` (1D y=f(x) curve editor) | `@weasel-js/ui` (re-exported by labkit) |
| `<SingletonExperimentProvider>` (one-trial state runtime) | `src/state/SingletonExperiment.tsx` |

## Conventions

- All DOM classes start with `lk-` (enforced by `scripts/check-class-prefix.ts`)
- Component CSS lives in a sibling `.less` file (e.g., `Split.less` next to `Split.tsx`)
- Each primitive ships with a `.test.tsx` and a `.stories.tsx`
- Design tokens are `--wzl-*` custom properties, from `@weasel-js/theme`; use them in component CSS, never hardcode colors. No `--lk-*` custom property is ever declared, so `var(--lk-…)` silently takes its fallback
- Capability types live in `src/instrument/types.ts`; do not redefine them in capability-specific modules

## Forking a primitive

If a primitive doesn't fit your needs, copy its source into your project. Each component is self-contained — TSX + LESS, no cross-imports beyond theme tokens.

## See also

- `docs/guides/1-recipes.md` — composition patterns
- `src/canvas/AGENTS.md` — canvas internals
- `src/layers/AGENTS.md` — layer list internals
- `docs/superpowers/specs/2026-04-26-labkit-design.md` — full design spec
