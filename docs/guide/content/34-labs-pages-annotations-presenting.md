# 34. Lab pages, annotations, and presenting

Chapter 33's routing lab is one page holding two instruments. This chapter gives it a page per instrument, lets a
reader pin marks to a route and say what each one found, and presents the lab as a figure with nothing around it.
It also covers the chrome a trial is built from, the loupe and eyedropper a lab carries, and how a lab hosts a
renderer that is not labkit's. Chapter 35 turns back to Stoat, with stories for its inspector panel in forge.

```weasel-embed
chapter: 34
width: 832
height: 600
```

Press the title, "Routing lab", and choose "Routing in a scene": the scene page replaces the route page. Choose
"Routing lab" to come back. Pick Rectangle in the lab's tool rail and drag a box around the route's first corner. The
Marks panel in the sidebar lists the mark: label it Kink from its status menu. Drag the Corner radius slider and the
mark stays solid; pick Curved under Style and it turns dashed, marked stale. Press Export in the toolbar for a picture
of the route with the mark on it. Then play and pause the figure below, which is the same lab presented.

```weasel-embed
chapter: 34
width: 832
height: 380
query: present
caption: The route page presented: one trial, no chrome, and play controls over its clock.
```

## Pages

A lab grows: a second instrument, a dashboard, a bench. Pages keep each one whole and give each its own stored
trials. Every page's `<Lab>` takes the same `pages` prop, a list of `LabPage`s (`{ href, label }`). Given two or more,
the title in the lab's header becomes a menu of them, the open one marked. Keep the list in one module that every page
imports, and never build a switcher by hand. Here that module is `pages.ts`:

```ts
--8<-- "stoat/src/steps/34-lab-pages/pages.ts"
```

The menu's entries are links. A page that is a document of its own has an `href` like `stats`, and the link drops a
trailing `.html`; `labRoutes()` from `@weasel-js/labkit/vite` serves those clean URLs under Vite. This step is one
document, the one the guide embeds, so its pages are hash routes: `#/` and `#/scene` name pages on the document
the address already holds. `currentPage(path, pages)` says which page a location is on, the longest match winning,
so `#/scene` is not taken for `#/`.

A link to a hash route changes the hash and nothing else, and `<Lab>` renders the lab it is given whatever the hash
says. So the step shows the page: `useCurrentPage(pages)` answers `currentPage` for the address and answers again
after a hash link, Back, or Forward, `useOpenPage` turns its index into the page's name, and the step renders that
page's lab:

```tsx
--8<-- "stoat/src/steps/34-lab-pages/RoutingLab.tsx"
```

Each page is a `<Lab>` of its own, listing one instrument, under a storage key of its own. So the two keep separate
records, and switching pages unmounts one lab and mounts the other. A page still tiles as many trials of its
instrument as a reader adds.

## Annotations

A lab shows a result, and a reader wants to point at it. A **mark** is a note drawn on an instrument's picture: a
stroke, a line, an arrow, a rectangle, an ellipse, or text. An instrument declares `annotations`, naming the
regions that take marks, and labkit supplies the rest: the drawing tools in the lab's rail, shared by every trial,
an overlay over each region, the Marks panel, undo, persistence, and Export. A region is a **target**:

```tsx
--8<-- "stoat/src/steps/34-lab-pages/routeMarks.ts:route-marks"
```

| Target field | What it says | Here |
|---|---|---|
| `id` | The target's name, in the Marks panel and an export's file name. | `route` |
| `canvas` | Makes the instrument's own canvas the target: the part of its world that a mark's position is stored as fractions of, so a mark stays on its feature at any size, and that an export shows. | A world box around both boxes. |
| `ground` | The color an export lays under the canvas's layers. | The lab's dark ground. |
| `positionDependsOn` | The config paths whose change means a mark no longer points at the same thing. | The levers that move the route in the style it has. |
| `positionValues` | What else the picture's position was worked out from, as values by name. | The two boxes. |

labkit covers the canvas with the overlay and draws the marks through the trial's own camera, so they pan and zoom
with the route. The rail's first tool, Interact, leaves the overlay out of input altogether. Any drawing tool puts it
over the picture, where a drag makes a mark, and Select moves and resizes marks already made.

An instrument whose picture is an element rather than a canvas names the element instead: `ref` for the element,
`content` for its size at zoom 1, `view` for a camera of its own, and `base()` for what an export draws the marks
over. `targets(state, config, trial)` is called with a trial rather than from inside one, so such an instrument makes
its refs with `perTrial`, which gives `render` and `targets` the same one for each trial on screen. Declare the target
from the first render, while its `ref` is still empty; the overlay looks again when the element attaches.

**Statuses.** `meaning.statuses` says what a mark may be labeled, here Good, Kink, and Overlap. Each row in the Marks
panel has a title field and a status menu, and a mark takes its status's color, so a fixed problem stops shouting
without anyone drawing it again.

**Staleness.** As a mark is made, labkit keeps the values of the target's `positionDependsOn` paths beside it, and
its `positionValues`. When one of them changes, the mark draws dashed, the Marks panel says "stale", and
`useAnnotations().isStale(mark, config)` answers true.

labkit compares the values without knowing what they mean, so choosing them is the instrument's judgment. `targets` is
handed the config, and names only the levers the current style reads: Stub for an elbow, Tension for a curve. The
corner radius is left out. It rounds an elbow's corners, which stay where they were, so a mark on a corner still marks
it. An auto lever counts at the value the instrument reported for it. The paths name config only, and dragging a box
straight up moves the route without changing a lever, so the target hands over the boxes themselves as
`positionValues`. Drag the box back where it was, and the mark is solid again.

**Undo.** A mark's drawing, moving, restyling, and removal are each an undo step, kept on a weasel history per
target. The trial's Undo takes back the most recent change, mark or setting, so the two histories read as one, and
a trial with `undo: false` still gets Undo and Redo once it declares `annotations`.

**Storage.** With no `storage` of the instrument's own, the marks and their undo history go in the trial's record,
saved a quarter second after the last change, and at once when the trial unmounts or the page is hidden. They
persist with the lab under its `storageKey`. An instrument whose marks belong in a format of its own declares
`storage: { load, save }`, and labkit then never writes the trial's copy. View, then Marks, in the lab's menu bar
shows and hides every mark without dropping any.

**Export.** The toolbar's Export opens a panel: the target, PNG or SVG, a scale of 1×, 2×, or 4×, and Download or
Copy. For a `canvas` target it draws the trial's visible layers again with the marks over them, at the export's own
scale, and it covers the target's world box rather than what the camera is on. The moving marker is drawn where the
clock has it, unless its layer is hidden. Any other target's picture is its `base()`: SVG markup, an image's `src`, or
a canvas, stretched over the whole `content` box.

An SVG export keeps the marks as vectors and carries a canvas as an image inside; only an SVG base keeps the whole
export vector. `useAnnotations()` reaches the same store from an instrument's `render` or its chrome, and its
`capture(target, options)` is what the panel calls, for an app's own export flow.
[Annotations](reference/13-app-frames/02-labs.md#annotations) has the store's whole API.

## Presenting

An export is a still picture. To put a running trial in front of someone, present it. A lab **presented** shows one
trial and nothing else: no header, no menus, no trial chrome, on a transparent ground. `<Lab present>` asks for it,
and so does `?present` in the page's address. The second figure above is made that way: the guide's embed adds the
query, and the step does nothing about it. Presenting is CSS over the one tree, so nothing remounts and a canvas keeps
its context.

A presented lab keeps its records apart, under its `storageKey` with `:present` after it, so an embed never shows or
changes the full lab's trials. A mark drawn in the first figure above does not appear in the second. `seed`
(`{ instrument?, config?, state?, view? }`) says what the presented trial opens on, the first of `opening` by
default, and a changed seed replaces the trial a visitor left. This lab needs none. `usePresentation()` gives
`{ active, enter, exit }` for a lab that presents its focused trial on a command, and Escape leaves a presentation
that `enter` began.

**The transport.** The trial's status strip is hidden with the rest of its chrome, the route instrument's
`<TrialTransport>` included. Over a presented trial with a clock, labkit lays play controls of its own: play and
pause, speed, and loop, plus a scrub bar and reverse for a clock that can seek. Space, the arrow keys, Home, End, R,
`<`, and `>` work them, and a run that has ended plays again after three seconds until someone touches them. They hide
in a box narrower than 480 pixels, and `transport={false}` leaves them off.

**Messages.** The page around a presented lab drives its clock by `postMessage`. A command is
`{ type: 'labkit:play' }`, `'labkit:pause'`, `{ type: 'labkit:seek', time }` on a clock that can seek, or
`'labkit:query'`, posted to the lab's window (an iframe's `contentWindow`). The lab posts a `labkit:state` to the
window around it as it starts presenting, on every play, pause, seek, speed, loop, and end, and when asked, never
once a frame:

```tsx
--8<-- "stoat/src/steps/34-lab-pages/RoutingLab.browser.test.tsx:presentation-states"
```

Each message carries `clock`, `playing`, `ended`, `time`, `duration`, `rate`, and `seekable`. A command sent before
the lab's first message is not seen. `messages={{ name, origins }}` names a lab, for a page holding several, and
limits the origins it hears and posts to; `messages={false}` turns the channel off.

**Stills.** `?still`, `?still=1200`, or `<Lab still>` presents with every clock paused, at that many milliseconds or
where it opens, with no play controls and nothing read from or written to storage. Once it has painted, the lab's
root gains the class `lk-lab--still-ready`, which a script taking a poster waits for.
[Presenting](reference/13-app-frames/02-labs.md#presenting) has the props in full.

## Chrome

What presenting hides is the trial's chrome. A trial is built from **contributions** to six regions: its `titlebar`,
`toolbar`, `palette`, `sidebar`, `viewport`, and `status` strip. Undo, the zoom controls, Export, and the Marks panel
are built-in contributions, and an instrument adds its own under `chrome`, as Chapter 33's transport was. A
contribution has an `id` and either an `item` the region lays out, such as a toolbar button or a sidebar section, or a
`render` of its own; `group`, `start`, and `end` place it.

```tsx
--8<-- "stoat/src/steps/34-lab-pages/routeInstrument.tsx:trial-transport"
```

A status strip's `item` is fixed text, declared once with the instrument. The route's length changes with every
lever and every drag, so it is a `render`, and it reads the trial with `useTrialState()`, which gives the state and
the config with auto levers resolved, as the instrument sees them:

```tsx
--8<-- "stoat/src/steps/34-lab-pages/RouteLength.tsx"
```

`<Lab chrome>` adds contributions to every trial, after each instrument's own, and `labChrome` adds them to the lab's
own regions: its `header`, `palette`, `sidebar`, `aside`, `footer`, and `overlay`.

Two props take built-ins away by id. `suppress` drops one and its shortcut with it, and `hide` drops a button but
keeps what it binds, so `hide={['undo', 'redo']}` leaves Mod+Z stepping the trial. Both throw on an id that is not
there. The route page suppresses the frame-rate meter:

```tsx
--8<-- "stoat/src/steps/34-lab-pages/RoutingLab.tsx:suppress-fps"
```

`sidebar="float"` moves every trial's sidebar into a panel over its body, and `header={false}` drops the header and
its menus for a lab framed by a page of its own. [Chrome](reference/13-app-frames/02-labs.md#chrome) lists the
built-in ids.

## The loupe and eyedropper

Chapter 30's loupe is a model with no surface; a lab has its own lenses over it. By default every `<Lab>` mounts the
full loupe, and while a loupe is mounted each trial's toolbar carries a Loupe toggle, an Eyedropper toggle, and the
color last picked. The full loupe is a large import. Chapter 33 passed `loupe={false}` and never loaded it, and the
route page mounts the lite loupe instead, one lens that follows the pointer, from its own entry point:

```tsx
--8<-- "stoat/src/steps/34-lab-pages/RoutingLab.tsx:loupe-lite"
```

Turn on Loupe in the route trial's toolbar and the lens follows the pointer over the canvas; turn on Eyedropper and
a click on the route shows its ink in the toolbar.

A lens shows a live copy of the trial unless the trial says otherwise. A `<CanvasStack>`, the stack of canvases a
`canvas` instrument draws on, declares itself. `<LensRegion>` declares DOM drawn again, a bare core scene, or a
canvas labkit did not create, and the last of these is also what the eyedropper samples.
[The loupe and eyedropper](reference/13-app-frames/02-labs.md#the-loupe-and-eyedropper) has the keys, and Chapter
30's [reference page on the loupe](reference/11-app-chrome/08-the-loupe.md#labkits-lenses) the lens models.

## Driving your own renderer

The renderer is the instrument's. A `canvas` instrument draws its layers through labkit's `CanvasStack`, and the
scene trial draws through weasel's renderer, but an instrument may draw with three.js or raw WebGL and keep the GL
context to itself. labkit's part is to say where to draw. A lab holds one surface its tiles are laid on, and
`@weasel-js/labkit/surface` reaches it:

| Export | What it does |
|---|---|
| `useSurfaceTile(id)` | Publishes an element's rect as a tile, under the id `useTileId(id)` gives: `<trial>/<id>` inside a trial. |
| `useTiledSurface({ onFrame })` | Runs once a frame with the tiles that changed. |
| `toDeviceRect` | Turns a rect into device pixels. |

The mark overlays above work the same way, each painting into the lab's shared buffer at its target's tile. An
instrument that brings a 3D renderer pairs this with Chapter 33's `orbit` capability. The routing lab needs neither.

## Testing the step

```tsx
--8<-- "stoat/src/steps/34-lab-pages/RoutingLab.browser.test.tsx"
```

Choosing the scene page in the title's menu moves the hash and swaps one lab for the other. A mark drawn around the
first corner goes and returns with the trial's Undo and Redo, stays solid through a change of corner radius, and is
stale while a box is nudged out of place and after the style changes. A second mount finds it with its status. The
last test presents the lab, finds no chrome, and hears `labkit:state` as the transport's Pause and then a posted
`labkit:play` change it.
