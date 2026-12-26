# 33. Instruments and trials

A lab is a page where parameters change and something redraws. It is how a feature gets tuned before it goes
into an app: the code under test runs on one side, a panel of levers sits on the other, and every change is drawn
at once. `@weasel-js/labkit` builds that page. This chapter covers the parts of a lab, the config its levers come
from, the capabilities that give a trial a canvas, layers, a clock, and undo, how a lab persists, and a weasel
scene inside a trial. Its example leaves Stoat for a lab of its own, the routing lab: Stoat's link is a straight
line with nothing to tune, and this lab is where a better route gets worked out. Chapter 34 gives the lab a second
page, notes pinned to a result, and an embed in this book; Chapter 35 turns back to Stoat.

```weasel-embed
chapter: 33
width: 832
height: 600
```

Drag the Corner radius slider and the route's corners round and sharpen as it moves; then press Undo in the
trial's toolbar, and the whole drag goes back in one step. Pick Curved under Style and the levers change with it.
Uncheck Construction under Layers and the dashed lines and dots go. Drag either box. Reload the page:
the lab is as you left it. Then press "Add trial" in the header, choose Scene, and drag a box in the new trial:
its links route again as it moves.

## A lab, an instrument, a trial

The lab's subject is one function. `route(from, to, settings)` answers the path of a link from two boxes and a
handful of levers, and it knows nothing of React, of labkit, or of the lab:

```ts
--8<-- "stoat/src/steps/33-routing-lab/route.ts:route-settings"
```

```ts
--8<-- "stoat/src/steps/33-routing-lab/route.ts:route"
```

The geometry is the engine's: a `PathBuilder` for the lines and the curve, and `withCorner` for an elbow's
rounded corners, the corner specs of Chapter 24, whose setback is cut to fit a short leg. The route cuts each
corner's radius further where it would swing the turn into a box, so a lane that clears a box stays clear once
rounded. `rotatedRectCorners` gives a box as it is drawn, so a link ends on a turned box's edge rather than where the
edge was before the turn.

An elbow is three legs, out, across, and in, wherever those clear both boxes. A side pinned away from the second box,
or a stub pinned past its near side, would send them through a box. The route keeps what is pinned, then goes around,
by the first way that never runs into itself, where one does. A straight line cannot go around, so it keeps a pinned
side only where it can leave by it:

```ts
--8<-- "stoat/src/steps/33-routing-lab/route.ts:elbow"
```

A lab's parts have names of their own:

| Word | What it is | Here |
|---|---|---|
| **Instrument** | A definition: a config, the state a run opens on, what it draws, and the capabilities it wants. Made with `defineInstrument`; only `initialState` and `render` are required. | Route, and Scene. |
| **Trial** | One run of an instrument, with a config, a state, a camera, and an undo history of its own. A lab shows any number, of one instrument or several, tiled side by side. | The trial the lab opens on, and any you add. |
| **Lab** | The page: `<Lab>` mounts a header, a menu bar, and the workspace the trials are tiled in, and applies a theme of its own. | `RoutingLab`. |

The route instrument draws two boxes and the route between them:

```tsx
--8<-- "stoat/src/steps/33-routing-lab/routeInstrument.tsx"
```

Its state is where the two boxes are, and its config is the levers. `render` is the instrument's DOM; with a canvas
it is drawn over the layers, and here it holds a handle over each box. The lab lists both instruments and opens on
a trial of the first:

```tsx
--8<-- "stoat/src/steps/33-routing-lab/RoutingLab.tsx"
```

`<Lab>` fills its container, so `.routing-lab` takes the step frame's height and the page never scrolls; each pane
scrolls inside the lab. A lab is the other frame weasel offers beside Chapter 32's editor frame, and it brings its
own theme, so the theme of Chapter 31 stops at its edge. `mode` picks that theme's color mode: the default,
`'auto'`, follows the reader's system, and this book's page is dark whatever the system says. The loupe, a lens
over a trial's picture, is a large import that loads only when asked for, and `loupe={false}` never asks; the
devtools panel is off for the same lack of room. labkit draws its chrome with core's, editing's, and ui's glyphs
and mounts no icon registry, so the step mounts `kitIcons` above the lab, as Stoat has since Chapter 5
([Icons](31-themes-icons-and-cursors.md#icons) in Chapter 31).

## Config

A lab's levers are a schema, written with `f`. `f.schema` builds the leaves Chapter 20 taught, so the same node
types, conditions, and auto rules apply, and the trial draws them in its sidebar with labkit's `ControlPanel`, the
lab row of Chapter 21's table. A number with both bounds is a slider, and a slider writes as it moves. Stub has only a lower one, since the
stub the route picks grows with the gap between the boxes, so it is a field to type in:

```ts
--8<-- "stoat/src/steps/33-routing-lab/config.ts:routing-config"
```

`.radio()` draws Style as segments. `showIf` hides Stub and Corner radius unless the style is an elbow, and Tension
unless it is curved. `ConfigOf` gives the config's type, and both instruments declare the one schema.

**Auto fields.** A leaf may be **auto**: nobody has pinned it, and the instrument decides its value, as Chapter 20
described for preferences. `.initial(AUTO)` opens Leaves by and Stub that way, and they read `undefined`, which is
why `RouteSettings` marks both optional and `route` chooses its own. `ConfigOf` still types them as a side and a
number. `.auto(fn)` would add a resolver, but a resolver is handed only the config, and the stub depends on where
the boxes are. So the instrument says what each came to, with `reportAuto`, from an effect:

```tsx
--8<-- "stoat/src/steps/33-routing-lab/BoxHandles.tsx:box-handles"
```

`.quote()` has the row read `auto · 75`. An auto row keeps its control live at that value, and any edit pins it;
the dot beside the label, named "Pin Stub", or Shift-clicking the label hands it back. A report is never stored,
one for a pinned path is ignored, and pinning a path ends the report it had. So each effect depends on whether its
lever is auto, and reports again when the lever is handed back, even at the value it reported before.

## Capabilities

A capability is a field on the instrument. Declaring it is what makes the trial provide the matching chrome, and
they compose. The ones this lab declares:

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
so the direction a link runs and its pace through a bend can be seen. Being `timed`, it is the only canvas that
redraws every frame. A clock opens playing only with a `rate`; outside a presentation the trial draws no play
controls, which is what the transport contribution is for.

The others: `stage` pans and zooms the instrument's own DOM at a fixed size; `orbit` is a 3D camera for a renderer
the instrument brings; `job` runs slow work off the render and folds its results into state; `dragDrop` adds a
palette to drag onto the canvas; and `annotations` lets marks be pinned to a picture (Chapter 34).
[Capabilities](reference/13-app-frames/02-labs.md#capabilities) has every field.

## Undo

**Every edit a lab's controls make is an undo step, and a burst of edits to one control is one.** A settings write
continues the step before it while it is to the same path, nothing else was recorded since, and either the write
is a draft or it lands within half a second of the last. So a slider's drag is one entry, and so is a run of
keystrokes. This is labkit's rule for every lab, and the trial keeps it with a weasel history of snapshots of
`state` and `config` together, Chapter 7's history under a lab.

An instrument's own edits follow the same rule through two setters. `setState(next)` is one step. `draftState(next)`
is a state an edit passes through: every draft up to the `setState` that settles it is one step, and none at all if
the edit ends where it began. A handle's drag is the case it exists for:

```tsx
--8<-- "stoat/src/steps/33-routing-lab/BoxHandles.tsx:handle-drag"
```

`useControlDrags` puts Chapter 13's dispatcher on the handle with one drag action, and ends the drag on a release, a
lost pointer, Escape, or an unmount. Two fingers can drag both boxes at once, so each write moves one box and leaves
the other where the state has it, and the last drag to end settles them both as one step. A canceled drag puts back
only its own box, and settling where the drag began records nothing. An arrow key does nothing while either box is
being dragged: a nudge would settle the drag's drafts early, and the drag's next move would undo it.

Once the drags have drafted, anything else that changes the boxes or the settings ends them, and the other change
stands. After an Undo the boxes stay where it put them; after a settings write, which closes the drafts' step, the box
stays where that write found it. Later moves, the release, and Escape write nothing. `live`, which `useControlDrags`
asks after each render, compares the boxes with what the drags last wrote and the config with the one their step
began under, by value, so two pointers drafting together never end each other; a move that comes before the render
makes the same check inside its write, where returning the state unchanged records no draft.

State kept outside the trial, a weasel scene or a store of the app's own, is handed over with
`useTrialHistory(source)`. The trial's Undo, Redo, and keys then step that history, a settings write is recorded
onto it, and the trial stops snapshotting `state`. `trialHistoryOf(history)` makes a source from a weasel
`History`, and the scene trial below hands over its scene's history this way.

## Persistence

With a `storageKey`, a lab's trials, their configs, states, and cameras, its layout, and its color mode survive a
reload, and stay in step across tabs. They go to IndexedDB, in a database named `labkit`, each record under a
prefix made from the key, so two labs with different keys never read each other's. This lab's key carries the
step's name, `stoat.lab.33`. A `storage` prop names another adapter of Chapter 11's kind; without a key, nothing
persists. [Persistence](reference/13-app-frames/02-labs.md#persistence) has the rest.

Each trial's title bar also holds these actions:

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
drag is the select tool's one entry, as in Stoat. Undo, Redo, and Reset do not run the handler: they carry the
links' data with the settings already.

## Camera gestures

A trial with a canvas has a camera, and the camera takes the input that moves it:

| Gesture | Default | What it does |
|---|---|---|
| `drag` | on | Pans. |
| `wheel` | `'plain'` | Zooms about the pointer; `'mod'` only with Cmd or Ctrl, `false` never. |
| `pinch` | on | Zooms, from a trackpad or a touch screen. |
| `tap` | on | Reports where a press released without dragging landed, to `canvas.onTap`. |
| `home` | off | A double click returns to the opening view. |

Whatever the camera does not take reaches the page, which is why a lab inside a scrolling page might set
`wheel: 'mod'`. `canvas.gestures` sets these per instrument, and `<Lab gestures>` overrides them key by key.

The camera runs on weasel's dispatcher (Chapter 13), and leaves alone a press on a control: a button, a slider, or
anything with a control's role. That is how the route instrument moves a box. Its `render` output sits in an
overlay above the layers, unzoomed, and each box has a handle there with the role of a button, placed with
`labWorldToScreen` from the trial's view. A press on a handle is the instrument's, and a press anywhere else pans.
The overlay needs an element there because a tap only says where a press landed: `canvas.onTap` hears it at its world
point, but a drag on the picture is the camera's, so a box that moves needs a press the camera leaves alone. The
handles go when Boxes is unchecked in the Layers list, which `trial.visibleLayers` says, and the camera pans there. In the
scene trial the scene's own dispatcher takes the input, and its select tool moves the boxes.

## The example

| File | What it holds |
|---|---|
| `route.ts` | `route()` and its settings: the lab's subject, with no React and no labkit. |
| `config.ts` | The one schema both instruments read, and where the route instrument's boxes open. |
| `layers.ts` | The route instrument's state, its four layers, and the layer list's labels. |
| `BoxHandles.tsx` | The overlay: a handle per box, and the auto levers' reports. |
| `routeInstrument.tsx` | The route instrument: canvas, layers, undo, clock, and transport. |
| `routingScene.ts` | The scene's boxes and links, the link's `derivePath` and `derivePose`, and the write that reroutes links. |
| `sceneInstrument.tsx` | The scene instrument: `useTrialScene`, `useTrialConfigChange`, and `<TrialSceneCanvas>`. |
| `RoutingLab.tsx`, `RoutingLab.css` | The lab, its icons, and the frame it fills. |

## Testing the step

```tsx
--8<-- "stoat/src/steps/33-routing-lab/RoutingLab.browser.test.tsx"
```

The first three tests call `route` alone, with plain assertions, since it is a pure function: an elbow out of the
facing side turns halfway across the gap, a pinned side and stub are kept, and a curve's control points reach
further with more tension. The rest mount the lab in the page's own frame. One reads the route layer's canvas at
the sharp corner, bare while the radius is 12 and inked once a drag takes it to 0, then presses Undo once and finds
the slider at 12, not at the 6 the drag passed through. One finds the Stub field at the value `route` chose, and
pinned after an edit. One watches the marker's canvas change as the clock runs and hides the construction layer
from the list. One adds a scene trial, drags a box, and reads the WebGL canvas where the old and the new route
run, before and after Undo. The last picks Curved, waits until IndexedDB holds it, unmounts, and finds Curved
chosen in a second mount. Every test removes the lab's records before it runs and after, the second time once the
unmounting lab has sent its last write. They run in a real browser because the claims are about one: pixels on
2D and WebGL canvases, a running clock, and records in IndexedDB across two mounts.
