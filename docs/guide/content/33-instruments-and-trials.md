# 33. Instruments and trials

Chapter 32's editor frame goes around an app. The other frame weasel offers goes around code that is still being
worked out. A **lab** is a page where parameters change and something redraws: the code under test runs on one side, a
panel of levers sits on the other, and every change is drawn at once. `@weasel-js/labkit` builds that page.

This chapter covers the parts of a lab, the config its levers come from, the capabilities that give a trial a canvas,
layers, a clock, and undo, how a lab persists, and a weasel scene inside a trial. Its example leaves Stoat for a lab
of its own, the routing lab: Stoat's link is a straight line with nothing to tune, and this lab is where a better
route gets worked out. Chapter 34 gives the lab a second page and marks pinned to a result, and Chapter 35 turns back
to Stoat.

```weasel-embed
chapter: 33
width: 832
height: 600
```

Drag the Corner radius slider and the route's corners round and sharpen as it moves. Press Undo in the trial's
toolbar, and the whole drag goes back in one step. Pick Curved under Style and the levers change with it. Uncheck
Construction under Layers and the dashed lines and dots go. Drag either box, then reload the page: the lab is as you
left it. Press "Add trial" in the header, choose Scene, and drag a box in the new trial: its links route again as it
moves.

## A lab, an instrument, a trial

The lab's subject is one function. `route(from, to, settings)` answers the path of a link from two boxes and a
handful of levers, and it knows nothing of React, of labkit, or of the lab:

```ts
--8<-- "stoat/src/steps/33-routing-lab/route.ts:route-settings"
```

```ts
--8<-- "stoat/src/steps/33-routing-lab/route.ts:route"
```

The geometry is the engine's: a `PathBuilder` (Chapter 24) for the lines and the curve, and `withCorner`, which
rounds one corner of a path, for an elbow's turns. An elbow is three legs, out, across, and in, and where those would
run through a box the route goes around it. The rest of `route.ts` works that out, and none of it is about labs.

A lab's parts have names of their own:

| Word | What it is | Here |
|---|---|---|
| **Instrument** | A definition: a config, the state a run opens on, what it draws, and the capabilities it wants. Made with `defineInstrument`; only `initialState` and `render` are required. | Route, and Scene. |
| **Trial** | One run of an instrument, with a config, a state, a camera, and an undo history of its own. A lab shows any number, of one instrument or several, tiled side by side. | The trial the lab opens on, and any you add. |
| **Lab** | The page: `<Lab>` mounts a header, a menu bar, and the workspace the trials are tiled in. | `RoutingLab`. |

The route instrument draws two boxes and the route between them:

```tsx
--8<-- "stoat/src/steps/33-routing-lab/routeInstrument.tsx"
```

Its state is where the two boxes are, and its config is the levers. `render` is the instrument's DOM. With a canvas
it is drawn over the layers, and here it holds a handle over each box.

The lab lists both instruments and opens on a trial of the first:

```tsx
--8<-- "stoat/src/steps/33-routing-lab/RoutingLab.tsx"
```

`<Lab>` fills its container, and each pane scrolls inside it. It brings a theme of its own, so the theme of Chapter 31
stops at its edge, and `mode` picks that theme's color mode; the default, `'auto'`, follows the reader's system. The
loupe, a lens over a trial's picture, and the devtools panel are off here for lack of room, and Chapter 34 turns a
loupe on. labkit mounts no icon registry, so the step mounts `kitIcons` above the lab, as Stoat has since Chapter 5.

## Config

A lab's levers are a schema, written with `f`. `f.schema` builds the leaves Chapter 20 taught, so the same node
types, conditions, and auto rules apply, and the trial draws them in its sidebar with labkit's `ControlPanel`. A number
with both bounds is a slider, which writes as it moves. Stub has only a lower bound, so it is a field to type in:

```ts
--8<-- "stoat/src/steps/33-routing-lab/config.ts:routing-config"
```

`.radio()` draws Style as segments. `showIf` hides Stub and Corner radius unless the style is an elbow, and Tension
unless it is curved. `ConfigOf` gives the config's type, and both instruments declare the one schema.

**Auto fields.** A leaf may be **auto**: nobody has pinned it, and the instrument decides its value, as Chapter 20
described for preferences. `.initial(AUTO)` opens Leaves by and Stub that way, and they read `undefined`, so
`RouteSettings` marks both optional and `route` chooses its own. `ConfigOf` still types them as a side and a number.

The panel should show what the route chose. `.auto(fn)` would add a resolver, but a resolver is handed only the
config, and the stub depends on where the boxes are. So the instrument says what each came to, with `reportAuto`, from
an effect:

```tsx
--8<-- "stoat/src/steps/33-routing-lab/BoxHandles.tsx:box-handles"
```

`.quote()` has the row read `auto · 75`. An auto row keeps its control live at that value, and any edit pins it.
Pressing the dot beside the label, named "Pin Stub", or Shift-clicking the label hands it back. A report is never
stored, one for a pinned path is ignored, and pinning a path ends the report it had. So each effect also depends on
whether its lever is auto, and reports again when the lever is handed back, even at the value it reported before.

## Capabilities

Config gives a trial its levers. The rest of what a trial has comes from **capabilities**, fields on the instrument:
declaring one makes the trial provide the matching chrome, and they compose. The ones this lab declares:

| Field | The trial then provides | Here |
|---|---|---|
| `canvas` | A stack of `<canvas>` elements, one per layer, with pan and zoom, redrawing only the layers that changed. Each layer's `draw(ctx, { state, config, zoom, phase, … })` works in world coordinates, the camera applied. | The boxes, the route, the construction, and the marker, opening at zoom 1 with no pan. |
| `layers` | A Layers section in the sidebar that hides and reorders the canvas's layers. | All four, labeled. |
| `clock` | Playback time on `trial.clock`, declared as a [clock](reference/08-motion/01-clocks.md); a layer marked `timed` redraws as it moves. | A 2.5-second pass, looping, playing from the start. |
| `chrome` | Contributions to a region of the trial: its title bar, toolbar, palette, sidebar, viewport, or status strip. | `<TrialTransport>`, the play controls, in the status strip. |
| `undo` | Undo and Redo, on unless `undo: false`. | The default. |
| `tools` | A palette and a tool slot of the trial's own. | The scene trial's Select. |

```ts
--8<-- "stoat/src/steps/33-routing-lab/layers.ts:route-layers"
```

The marker's layer reads `phase`, how far the clock is through its pass, and puts a dot that far along the route,
so the direction a link runs can be seen. Being `timed`, it is the only canvas that redraws every frame. A clock
opens playing only with a `rate`, and outside a presentation (Chapter 34) a trial draws no play controls, so the
instrument contributes a transport.

This lab leaves out the others: `stage` pans and zooms the instrument's own DOM at a fixed size; `orbit` is a 3D
camera for a renderer the instrument brings; `job` runs slow work off the render and folds its results into state;
`dragDrop` adds a palette to drag onto the canvas; and `annotations` lets marks be pinned to a picture (Chapter
34). [Capabilities](reference/13-app-frames/02-labs.md#capabilities) has every field.

## Undo

**Every edit a lab's controls make is an undo step, and a burst of edits to one control is one.** A settings write
continues the step before it while it is to the same path, nothing else was recorded since, and either the write
is a draft or it lands within half a second of the last. So a slider's drag is one entry, and so is a run of
keystrokes. The trial keeps them in one of Chapter 7's histories, as snapshots of `state` and `config` together.

An instrument's own edits follow the same rule through two setters. `setState(next)` is one step. `draftState(next)`
is a state an edit passes through: every draft up to the `setState` that settles it is one step, and none at all if
the edit ends where it began. A handle's drag is the case it exists for:

```tsx
--8<-- "stoat/src/steps/33-routing-lab/BoxHandles.tsx:handle-drag"
```

`useControlDrags` puts Chapter 13's dispatcher on the handle with one drag action. The drag ends on a release, or is
canceled by Escape, a lost pointer, the window losing focus, or an unmount. Every move writes a draft and the end
settles them, a canceled drag at the place it began. Two fingers can drag both boxes at once, so each write moves one
box and leaves the other where the state has it.

Another edit can land while a drag is running, such as an Undo or a settings write. `useControlDrags` asks the drag's
`live` after each render, and here it answers false once anything else has changed the boxes or the config. The drag
is then over and writes nothing more, so the other edit stands.

State kept outside the trial, a weasel scene or a store of the app's own, is handed over with
`useTrialHistory(source)`. The trial's Undo, Redo, and keys then step that history, a settings write is recorded
onto it, and the trial stops snapshotting `state`. `trialHistoryOf(history)` makes a source from a weasel
`History`, and the scene trial below hands over its scene's history this way.

## Persistence

With a `storageKey`, a lab's trials, their configs, states, and cameras, its layout, and its color mode survive a
reload, and stay in step across tabs. They go to IndexedDB, in a database named `labkit`, each record under a
prefix made from the key, so two labs with different keys never read each other's. This lab's key carries the
step's number, `stoat.lab.33`. A `storage` prop names another of Chapter 20's storage adapters; without a key, nothing
persists. [Persistence](reference/13-app-frames/02-labs.md#persistence) has the rest.

A reload keeps each trial as it stands. The actions in a trial's title bar keep, copy, or discard it:

| Action | Effect |
|---|---|
| Save snapshot (Mod+S) | Keeps the trial's config, state, auto paths, and clock position under a name. Load snapshot appears once one exists. |
| Clone trial | A copy beside the original, with an undo history of its own. |
| Reset trial | Back to the instrument's defaults, in the same place; undo starts afresh. |
| Close trial | Removes it, except the last. |

## A scene in a trial

The route instrument draws boxes it owns. In an app the boxes are nodes, and a link is Chapter 25's derived node:
it stores no geometry, `dependsOn` names its two boxes, and the scene derives its path and pose whenever either
moves. The scene instrument puts that in a trial, with `route` as the link's `derivePath`:

```ts
--8<-- "stoat/src/steps/33-routing-lab/routingScene.ts:routing-data"
```

The scene derives a link's path again when a box it depends on moves or when the link's own `data` changes, and not
when anything else its function reads does. So the settings live on the link: a change of settings is a write to
each link's `data`, whichever links the scene holds by then, and the scene routes it again. The two functions are
registered under `ROUTE_KEY`, as Chapter 25 registered Stoat's link, because the trial keeps its scene as JSON.

`useTrialScene(ctx, create)` makes the trial's scene, keeps it in `state` as JSON so persistence, Clone, Reset, and
snapshots carry it, and calls `create` again on Reset. `<TrialSceneCanvas>` mounts it with the kit's providers,
hands the scene's history to the trial, and follows the trial's tool slot. `useTrialConfigChange` runs inside
every settings write, after the value lands and before anything renders, so what it writes on the scene joins the
write's own undo entry:

```tsx
--8<-- "stoat/src/steps/33-routing-lab/sceneInstrument.tsx:scene-body"
```

```ts
--8<-- "stoat/src/steps/33-routing-lab/routingScene.ts:route-links-with"
```

A slider's drag in the scene trial is then one entry that puts back both the setting and the links, and a box's
drag is the select tool's one entry, as in Stoat. Undo, Redo, and Reset do not run the handler, since what they put
back already holds the links' data.

## Camera gestures

The scene trial's canvas takes its own input. A trial with the `canvas` capability has a camera instead, and the
camera takes the input that moves it:

| Gesture | Default | What it does |
|---|---|---|
| `drag` | on | Pans. |
| `wheel` | `'plain'` | Zooms about the pointer; `'mod'` only with Cmd or Ctrl, `false` never. |
| `pinch` | on | Zooms, from a trackpad or a touch screen. |
| `tap` | on | Reports where a press released without dragging landed, to `canvas.onTap`. |
| `home` | off | A double click returns to the opening view. |

Whatever the camera does not take reaches the page, so a lab inside a scrolling page might set `wheel: 'mod'`.
`canvas.gestures` sets these per instrument, and `<Lab gestures>` overrides them key by key.

A drag on the picture is the camera's, so an instrument that wants a drag of its own needs a press the camera leaves
alone. It leaves alone a press on a control: a button, a slider, or anything with a control's role. That is how the
route instrument moves a box. Its `render` output sits in an overlay above the layers, unzoomed, and each box has a
handle there with the role of a button, placed with `labWorldToScreen` from the trial's view. A press on a handle is
the instrument's, and a press anywhere else pans. `trial.visibleLayers` says which layers are shown, so the handles go
when Boxes is unchecked in the Layers list.

## Testing the step

```tsx
--8<-- "stoat/src/steps/33-routing-lab/RoutingLab.browser.test.tsx"
```

`route` is a pure function, so it is tested alone, with no lab: an elbow turns halfway across the gap, a pinned side
and stub are kept, and a curve's control points reach further with more tension. The lab's tests pin what this chapter
claimed of labkit. One Undo takes back a whole slider drag, past the value it went through on the way; the Stub field
reads the value `route` chose until an edit pins it; dragging a box in the scene trial draws its link along the new
route, and Undo puts it back; and a second mount of the lab finds the style the first one left.
