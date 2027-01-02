# Concepts

The mental model behind `@weasel-js/core`. Read this before writing code.

## `<Canvas>`

> `<Canvas>` is `@internal` and not exported from the public barrel.
> Consumers use `<SceneCanvas>`, which mounts it.

A single `<canvas>` element wired up: it owns DPR setup, layer composition,
and the pointer-event router. It composes layers that are already built
(`CanvasLayers`) and knows nothing of a scene; `<SceneCanvas>` builds those
layers from its `scene` and `layers` props, and selection, picking, the kind
registry, and the scene-aware overlays live there.

There are no controller-override props.
Move, resize, rotate, insert and area-select are actions in the Actions
Registry; you change what they do by binding different gestures to them, by
passing behaviors through a binding's `opts`, or by registering your own
descriptor under the same id. See [hooks.md](./hooks.md),
[extending.md](./extending.md), and `packages/core/src/canvas/surface/Canvas.tsx`.

### Paint and render are separate

The canvas paints from its own animation frame, not from a React render.
`requestRedraw()` marks it dirty and the next frame paints, so many redraws in
one tick cost one paint. A view written through `setView()` on the
`<SceneCanvas>` ref costs no React render at all — `getView()` reads it back
mid-frame, `subscribeView()` reports changes. A canvas holding a `view` prop is
controlled instead: `setView()` refuses the local write, warns once, and
forwards the value to `onViewChange`, so the owner's render is still paid.

Pixels and DOM can therefore be a frame apart, and pixels lead both times. What
differs is what it takes to bring the DOM along:

- **A view change leads with pixels.** `setView()` writes a ref and paints on
  the frame without rendering at all, so DOM built from the view stays stale
  until something else re-renders it. Position DOM pinned to world coordinates
  from `subscribeView`, and it moves on the frame the pixels move.
- **A scene change also leads with pixels.** `<SceneCanvas>` repaints on a scene
  write without re-rendering itself: the layers read the scene at paint time, so
  nothing about drawing the new content needs a commit. DOM built from scene
  data comes from whoever subscribed for it — `useScene`'s default, a panel's
  own subscription — and lands on that subscriber's render, not the canvas's.
  Chrome that must be in lockstep compares `getPaintedVersion()` — the content
  version the pixels were painted from — against the version it is about to
  render, and defers a frame when they differ. It reads `0` until the first
  paint lands, which is not a version any scene has: a new scene starts at `1`,
  so `0` means "nothing painted yet".

  So under `useScene(…, { subscribe: false })` a host driving poses from a
  frame loop pays no render per write.

For readouts and panels either skew is invisible. Reading the drawing buffer
back outside a paint can likewise see the previous frame; `subscribeFrame()`
runs on the frame that painted. `syncPaint` restores painting at commit time.

Nothing paints while `document.hidden` is true, `syncPaint` included — a
background tab still commits React updates, and a sync paint is the one path
the browser's own frame throttling does not stop. A buffer read back from a
hidden tab therefore returns the frame from before the tab was hidden. The
dirty flag holds until `visibilitychange` brings the surface back.

**Do not render scene-derived DOM inside `startTransition`.** React defers a
transition deliberately and nothing forces it to catch up, so that DOM can
diverge from the canvas without bound, and nothing warns — React exposes no way
to ask whether the current render is a transition. Render that DOM outside the
transition, gated on `getPaintedVersion()` when it must be in lockstep, or set
`syncPaint`.

## What `<SceneCanvas>` turns on

A bare `<SceneCanvas>` renders its scene and nothing else. The `selection`
API works, so a consumer binding has a selection to act on, but no input sets
it. There is no tool and no active tool, no standard action and no key, no
clipboard, no drop or paste, and no selection chrome. The gesture dispatcher is
mounted, so a binding a consumer adds — an `ambient` entry, a tool, an action
with a `defaultBinding` — routes as usual, with no base tool ahead of it.

Behavior is turned on by passing `FeaturePreset` objects in `features`. The
presets below come from `@weasel-js/editing/presets` (`import * as presets`);
core exports the `FeaturePreset` type and, from `@weasel-js/core/presets`, the
view presets, which editing re-exports. A preset can include others, and
passing it turns those on too; any of them can also be passed alone:

| Preset | Registers |
|---|---|
| `presets.view` | wheel pan and zoom, pinch, the zoom keys, edge pan; a middle-button drag pans under any tool; the hand tool (`presets.viewTools`), held on Space |
| `presets.select` | the select and lasso tools (`presets.selectTools`), the select tool as the initial active tool and Escape's return target |
| `presets.outline` | the selection outline, whichever tool sets the selection |
| `presets.pick` | `presets.select` and `presets.outline` |
| `presets.move` | ambient drag-to-move and Alt-drag-to-clone bindings |
| `presets.resize` | the resize handles, drawn and bound |
| `presets.rotate` | the rotation handle, drawn and bound |
| `presets.transform` | `presets.resize` and `presets.rotate` |
| `presets.edit` | `presets.escape` (Escape, cancel-gesture), `presets.contextMenu`, `presets.selectAll`, `presets.duplicate` (with transform-again), `presets.delete`, `presets.group`, `presets.nudge`, `presets.style` (fill and stroke), `presets.clipboard`; Cmd/Ctrl+V pastes nodes a kit canvas copied, and nothing else |
| `presets.arrange` | `presets.flip`, `presets.reorder`, `presets.align`, `presets.distribute` |
| `presets.pathfinder` | the pathfinder booleans and the live boolean group |
| `presets.ingest` | dropped and pasted content: images, SVG, files, and consumer content handlers, on Cmd/Ctrl+V or an OS drop |
| `presets.draw` | every preset above but `presets.pick` and `presets.transform`, whose parts it includes itself |
| `presets.shapeTools` | the tools that make things: the shapes |

Path edit, the pen, the pencil, the knife, the path commands and Create Outlines are
`@weasel-js/path-tools`': its `pathTools.paths` (`pathTools.anchorKeys`, `pathTools.outlines`, `pathTools.pathEdit`,
`pathTools.pathCommands`), which `pathTools.pathTools` includes, and the tools `usePathToolsTools` builds.

Text is a package of its own, `@weasel-js/text-tools`: `textTools.text` teaches a canvas the text node
kind (its painter, routing, properties, inserts, in-place editor, a double-click opening it, and
plain-text paste), `textTools.textTools` adds the text and sticky-note tools, and `textTools.whiteboard` is
text and the sticky note with view, pick, move, resize, and edit.

A preset holding only actions, tools, and includes is a bundle; one with any
other role (an ambient binding, chrome, an ordering rule) is an atom, whose
parts only work together. `describePresets` gives every preset as data. A
package's preset goes beside core's the same way; `docs/extending.md`
("Presets") has the shape. A canvas supplying its own select tool passes
`presets.outline` rather than `presets.pick`, so the built-in one is not mounted
beside it. Only the presets an app imports reach its bundle.

**Navigation comes from `presets.view` and nothing else.** Without it (or a
preset including it: `presets.draw`, text-tools' `textTools.whiteboard`) the canvas does not
wheel, pinch, edge-pan, or answer the zoom keys. `viewport` configures what
`presets.view` turns on and implies nothing; a development build warns when it is
passed alone. A tool brings the kit actions it binds, so
`defaultTools={['rect']}` registers `insert` and `defaultTools={['hand']}`
drags the view under any preset, and `actions` adds, overrides or removes on
top of all of it.

**Names are an optional entry.** `@weasel-js/editing` maps core's
preset names to the objects: `namedFeatures('pick', 'move')` is
`[presets.pick, presets.move]` and means exactly that, with nothing implied.
`FEATURE_NAMES` lists every name, `FEATURE_PRESETS` keys each object by it, and
`FEATURE_ACTION_IDS` is the table of which kit action each preset registers
itself. For a page that picks presets by name (a URL, a settings file); importing
it puts every core preset in the bundle.

`move`, `resize` and `rotate` belong to the selection, not to the select tool:
they are always-live entries (editing's `createSelectionMoveContribution`,
`createSelectionResizeContribution`, `createSelectionRotateContribution`), so a drag on the selection moves it under
any tool that leaves the drag unclaimed. The select tool itself only chooses:
it picks on press, marquees on an empty drag, and clears on an empty click.

## `<SceneViewCanvas>` and `<MinimapCanvas>` (detached views)

Three primitives can render a second view of a scene. Pick by where the
inset lives and whether it's interactive:

- **`<SceneViewCanvas>`** — a pointer-inert, read-only `<canvas>` that
  renders a `Scene` at an arbitrary `view`. Has its own GL context and DOM
  node. Use for thumbnails, side-by-side previews, printable snapshots, or
  any second view that doesn't accept input.
- **`<MinimapCanvas>`** (`@weasel-js/minimap`) — `<SceneViewCanvas>` plus a
  viewport-rectangle indicator and click/drag-to-recenter against a `mainView`
  callback. Use as a navigation widget in a sidebar/panel — a distinct DOM
  location from the main `<SceneCanvas>`. The same package's
  `createMinimapContribution` puts the minimap inside the main canvas instead,
  as one `ambient` entry.
- **`createViewportLayer`** — renders an inset *inside* the main
  `<SceneCanvas>`'s drawing buffer (superimposed PiP). Use when the inset
  must live as pixels in the main canvas, e.g. for a screenshot-stable
  minimap or a print-included overview.

With no scene at all, **`<DrawCanvas>`** paints a `DrawCommand` list (or a
function returning one) onto the same kind of detached surface: sized in CSS
pixels, DPR-correct, repainting behind the visibility gate. It is for drawing
something that has no scene, like a package that knows nothing of scenes. Where
a scene exists, render it with one of the components above.

```tsx
import { SceneCanvas, useScene } from '@weasel-js/core';
import { MinimapCanvas } from '@weasel-js/minimap';
import { useState } from 'react';
import type { View } from '@weasel-js/core';

function App() {
  const scene = useScene<Data, Layer, Pose>({ systemLayers: [{ id: 'default' }] });
  const selection = useSelection();
  // Named apart from the ref's `setView()`: a `view` prop makes both canvases
  // controlled, so every camera move here is a React render.
  const [view, setMainView] = useState<View>({ x: 0, y: 0, scale: { x: 1, y: 1 } });

  return (
    <>
      <SceneCanvas
        width={600} height={400}
        scene={scene} selection={selection}
        view={view} onViewChange={setMainView}
        layers={{ scene: { drawOne: (n, p) => [/* … */] } }}
      />
      <MinimapCanvas
        scene={scene}
        mainView={view}
        mainViewDims={{ width: 600, height: 400 }}
        onMainViewChange={setMainView}
        width={200} height={140}
        drawOne={(n, p) => [/* stripped-down minimap variant */]}
        fit="scene"
      />
    </>
  );
}
```

A view *inside* the main canvas is a `<CanvasView>` instead.

## Adapter

An **adapter** is the object the interaction layer reads a scene through
(`getNodes`, `getPose`, hit-tests, selection) and writes it back through (the
mutators ops apply). `<SceneCanvas>` builds one from the scene you give it, so
most apps never hold one; `useSceneAdapter(scene)` builds the same thing for
whatever sits outside the canvas, such as a pose animation. A flat list of
items is a scene too: `useScene({ items })`.

Each reader asks for a narrow slice of the contract (`MoveAdapter`,
`InsertAdapter`, `AreaSelectAdapter`), and
the scene's adapter satisfies all of them. A store the kit does not own gets a
hand-written adapter implementing the slices its readers take. See
[adapters.md](./adapters.md).

## Pose

A **pose** is the snapshot of an object the kit reads and writes. Its shape
is up to you — generic over `TPose`. The common case is a rect:

```ts
interface Pose { x: number; y: number; width: number; height: number }
```

Other shapes ship: `RotatedPose` (rect + `rotation`), `Path` (the kit's
polygon/cubic-bezier representation), `TextPose`. For non-rect poses, supply
a `PoseDescriptor<TPose>` (see [extending.md](./extending.md)) so the
rect-flavored math (resize, area-select, snap origin) still works.

`getPose` / `setPose` are **local-coordinate** — relative to the object's
parent — and `getWorldPose` is the composed reading that rendering, picking and
chrome consume. A container's pose is a frame: a child's stored pose is in it,
so moving the container writes one pose, rotating it rotates its contents, and
resizing it leaves them where they draw. A container whose pose derives from
its children (`dependsOn: 'children'` with a `derivePose`) is an envelope, not a
frame, and its children share the frame above it. The default strategy is
`RIGID_POSE_COMPOSITION`, which reads a rect pose's `x`, `y`, `width`,
`height`, `rotation` and `transform`; a scene of any other pose names its own in
`useScene({ composition })` — the type requires it — or names
`IDENTITY_POSE_COMPOSITION`, under which every pose is world and a container
groups its children without carrying them. The scene holds the strategy as
`scene.composition`, and the canvas, the adapter, the layout pass, picking, and
every built-in action read it from there. A saved scene from before version 3
stored every pose as world, and loading one makes each local
(`localizeWorldPoses`).

## Pose override

A node's **pose** is document state: undoable, serialized, the answer to "where
is this". A pose **override** is the same value for one frame — `scene.overrides`
holds a per-node `{ pose?, alpha?, path?, data? }` that the render and hit-test paths read
through, and that history and `toJSON()` never see. A 60 Hz camera, a drag
preview, a physics settle and an animation tween all want this: motion that is
not an edit. Overrides are editing-session state: an `EditingSession` over the
scene holds its own, so a preview in one canvas does not show in another
(`docs/editing-sessions.md`).

```ts
const entry = { pose: { x: 0, y: 0, width: 16, height: 16 } };
scene.overrides.set(id, entry);   // once

// per frame
entry.pose.x = simulation.x;      // mutate in place — no allocation
scene.overrides.commit();         // publish
```

The painter memo keys on pose *reference*, so an
in-place mutation without a commit paints the previous frame and reports no
error. `commit()` drops the pose-keyed memo slots of every overridden node.

To promote a frame to document state — dropping a drag, baking a settle — write
it once through `setPose` and `clearAll()`. That is the one step that belongs in
the undo stack.

`data(stored)` answers the data a node is shown with, worked out from the data it
stores, so a recorded write made while it is installed shows through. Replace the
function to change what it answers; the shown node is kept per stored data and
function. `nodeAsShown(scene.overrides, node)` is its one read: both scene walks,
picking and the pick index, drawn bounds, text and measurement hits, and the
effective reading of every derivation go through it, so a path effect re-derives
from what its source shows. A shown copy is marked, so applying an override to a
copy of one, however it was spread, does nothing. A text edit shows its drafts this
way, so the document holds no draft until the commit (2026-10-23).

Commands and exports act on the document, and read it through
`documentOf(scene)`: the same scene with its overrides empty, so `effectivePose`,
`derivedDepOf`, the canvas's derived paths and drawn bounds all answer what the
document holds when handed it. Expand to Paths, Slice, `drawnBoxes` (Align, Flip,
resize and rotate sessions, snap targets), draw's SVG save and the diagram page
export take it at their entry; `documentPose` and `documentDepOf` are the same
reading (2026-10-24).

Several writers can override one node at once — a drag's hold and a live
route, a move and its previewed follower data — and each entry `set` is a
**ply** over the ones set before it. For each field the most recently claimed
ply that gives it wins; `alpha` multiplies through every ply, and `data` runs
each ply's function on what the plies under it show, so a gesture's preview
keeps an open edit's draft. Setting an installed entry again brings it to the
top. Releasing a ply shows what lies under it. A writer checks and releases
only its own: `has(id, entry)` and `clear(id, entry)`. A writer asking whether
another one moves the node reads `read(id)?.pose`, not `has(id)`, which a data
draft answers too (2026-10-24).

A ply's `path` is drawn in the box of the `pose` it gives beside it, so a pose
from a ply above carries the path from that box to its own: a move laid over a
skinned node carries the bent path, and paint and pick agree. A path given with
no pose, as a live route's is, is drawn where it is (2026-10-24).

`clear(id)` drops every ply, as removing the node does, and each keeps its
place: a writer setting its entry again goes back where it stood, whatever order
the writers come back in, so stacking and the order data composes in survive a
remove and restore. Every writer checks `has(id, entry)` on each frame and sets
its entry again when it is gone — holds, rigs, pose targets and reflow glides
alike (2026-10-24).

A writer publishing whole frames takes a `hold()`: `set(poses)` publishes poses,
`show(frame)` poses and data. Each frame is the whole picture of the hold's own
fields; a field it leaves out shows what the plies under it say. A hold puts
back an entry the table dropped when its node went, so a node deleted and
restored mid-gesture is shown again on the next frame.
`publishPreviews(scene, dispatcher)`, which `<SceneCanvas>` calls, is one: it shows
every in-flight handle's `previewPose` and `previewData` (except a
`previewHidesSource: false` handle's), and the nodes its `previewAdds` would add, so whatever derives from a node an anchor
drag or a paint scrub is changing follows it each frame, and releases them once the
handle's `onEnd` has committed. Previewed data is shown as the fields it changes
from the base supplied by the handle, laid over the data shown now, so
a write or an undo made mid-gesture shows through, as the commit will keep it.

## Animation target

A **target** is one value the animator can move. Its owner says how to read and
set the **committed** value, what shows when nothing is animating, and the
animator takes `target` in place of `onTick` on `tween`, `spring`, `physics`,
and `decay`.

```ts
const x = createTarget<number>({ get: () => box.x, set: (v) => { box.x = v; }, show: draw });
animator.tween({ target: x, to: 100, ms: 300 });
// 150 ms later, from anywhere:
animator.spring({ target: x, to: 40 });   // bends the motion; neither cancels the other
```

Two animations that each write a value through `onTick` are last-writer-wins.
Two on one target combine, by two rules:

- **An offset adds.** A tween or spring commits its destination as it starts and
  contributes only what it has left to travel, so `target.read()` is the
  committed value plus every offset. A coast has no destination and commits
  where it stops.
- **A hold stands in.** `animator.hold({ target, value, weight })` shows a value
  in place of the committed one: a drag preview, a timeline's sampled track, a
  rig clip. Several holds on a target are alternatives, mixed by weight; weights
  short of 1 leave the rest to the committed value. A hold given `composite`
  lays over the holds that came before it instead: `'replace'` covers them, and
  `'add'` adds its value onto what they show. On an
  angle axis the holds meet at their average direction by weight, so two turn the
  short way toward each other. A hold given `axes` holds only those, each by
  the target's name for it or by index: `axes: ['y']` on a point, and a rig's joints by name, so
  an arm solved by IK sits beside the clips holding the rest of a rig.
- **A hold covers the committed value on its way too.** The move a destination
  makes in the committed value is behind the hold, by the hold's weight on each
  axis: `tween({ target, to })` under a full hold shows nothing, and under one at
  0.5 shows half its travel, with no jump as it starts. What an animation shows
  apart from that move rides on top of the hold at full: a coast, a spring pushed
  where it stands, and a `from` away from the committed value, such as a recoil
  over a rig clip.

Leaving never moves the value on screen: a canceled animation commits where it
was, and so does a released hold unless told not to. A hold released that way
takes with it the share it covered of each move behind it, so a tween under a
full hold stays where the hold put the value and does not then play out. What
was riding on top of a hold when its animation stopped stays on screen
beside the hold; it is committed when the target's last hold goes, or taken up by
the next animation given a destination. Under one `cancelKey` a new
animation still interrupts the old, and a spring starts at the velocity of what
it interrupts; `interrupt: false` shares the key and adds. When something else
writes the committed value mid-flight, call `target.stop({ commit: false })` so
the writer wins. To drop one animation and leave the target's others going,
call its handle's `cancel({ commit: false })`.

A pose move can follow an undo instead: `tweenPose` and `springPose` given
`rewind: true` travel back to where they began when the move is undone mid-flight,
and forward again if it is redone on the way. It goes back along the path it
drew, at the pace it was playing. Given a `from` away from the node's own pose, it
runs back to that `from`, then rests on the undone pose.

A time scale below 0 plays an animation back to its start, where it ends as it would at its
end going forward: a tween on a target commits its start value, and `onDone` runs. The
motion a redirect gave a spring plays back only as far as the redirect, where blits started
its clock, and holds there; a loop and a stagger end once what they have in flight is back at
its start.

What is built on it:

| Value | Its target | Moved by |
|---|---|---|
| A node's pose | `adapter.poseTarget(id)`: `scenePoseTarget(scene, id)` over a scene, `createWrittenPoseTarget` over a store with no overrides | `tweenPose`, `springPose`, `animateOnSetPose`, reflow glides (`reflowTransition`, and `poseTransition` for any write the scene reports), momentum |
| The camera | `ViewAnimationApi.viewTarget`; on a `<SceneCanvas>` ref, `camera.target` | `useViewAnimation`, `animateView`; add a shake on the same animator, which the ref hands out as `camera.animator` |
| Vertex colors | `colorOverrides.target(id, channel, length)` | `tweenVertexColors`, `springVertexColors`, `staggerVertexColors` |
| A rig's pose | `rig.target` | clips: a `SampledTrack<Pose>` given `target` and `weight` |
| An element's inline style | `createElementTarget({ element, style, value })` | any of the above primitives; a run given `compositor: 'auto'` can go to `Element.animate` (below) |
| Anything else | `createTarget({ get, set, axes?, show? })` | any of the above primitives |
| Many like values | a row of `createTargetTable({ axes })` | any of the above primitives, on `table.target(row)` |

A pose animation over a scene therefore writes the document once, at its start,
and shows its travel through a pose override. A hand-written adapter's store has
no overrides, so `createWrittenPoseTarget` writes it the pose on screen each frame
while the target keeps the committed pose. The values are computed by blits
(`@msb235/blits`), behind `packages/animator/src/engine/`; no blits type is
public. blits clocks the voices and sums them. Holds are not voices: they are folded
here, in `engine/holdStore.ts`, since blits weighs a voice whole and a hold can
cover some axes and turn an angle, and a table's rows keep their holds' values and
weights in flat arrays of the table's, which its pass reads. blits stays a repository of its own, not a
`@weasel-js` package. A target is moved by one animator at a time.

Thousands of like values go in a **target table**, where a target apiece would
cost a read apiece:

```ts
const dots = createTargetTable({ axes: 2 });          // each row is [x, y]
const row = dots.add([10, 20]);
animator.tween({ target: dots.target(row), to: [300, 40], ms: 400 });
// after each frame, every row's value on screen, back to back:
upload(dots.shown);
```

A row is a target like any other. Its committed value lives in `table.committed`,
and the animator fills `table.shown` for every moving row in one pass over flat
arrays, about 5 ns a row. `shown` is a `Float64Array` unless the table is made with
`shown: Float32Array`, for a painter that uploads it as it stands.

A row's holds fold in the same pass, and so does what they cover of a move behind them: an
animation with a destination on a row runs its voices on a lane subject of its own, which the
pass scales by what the row's holds leave showing. A target alone keeps such voices among its
own, which reads faster while nothing holds it, and takes the covered share off as it is read.
`animator.holdRows({ table })` holds many rows at once from two flat arrays the caller writes,
`values` laid out as `committed` and one weight a row, then `touch()`es: a hold on each row,
mixed with the row's other holds, with no function asked per row.

A reader of many targets that wants numbers calls `target.readInto(out, at)`, which
writes the value's `axisCount` axes into a buffer and builds no value. Axes that
define `add` and `write` let a read skip the array of axes as well; the ones the
kit supplies all do.

### Element targets and the compositor

`createElementTarget({ element, style, value })` is a target shown as an element's inline style:
`style(value)` answers the CSS, by property as `Element.animate` takes a keyframe's. On the main
thread it writes that CSS each frame, like any target's `show`. A `tween`, `spring`, `decay` or
`physics` on it given `compositor: 'auto'` or `'require'` is handed to `Element.animate` instead, and
played by the browser's compositor with no per-frame work on the main thread, when all of these hold:

- nothing else moves the target: no other animation (one under the same `cancelKey` is interrupted
  first), no hold, and it is no table's row;
- it has no `onTick`, which would need its value on the main thread every frame;
- `style` sets only `COMPOSITOR_PROPERTIES`: `transform`, `translate`, `rotate`, `scale`, `opacity`;
- the environment has `Element.animate` (jsdom does not), and the run has length.

Every target animation takes `compositor: 'off' | 'auto' | 'require'`: `'off'`, the default, never
hands off, `'auto'` hands off where the rules allow, and `'require'` throws naming the rule that
failed. `animator.live()` marks a handed-off row `compositor: true`. The default is `'off'` because the
compositor is the slower path past a few thousand elements, and where that crossover falls depends
on the machine and on how busy the main thread is, which the caller knows and the animator does not
(ruled 2026-11-06).

The run's whole motion is a function of its own clock — a tween's eased path, a spring's or coast's
closed form, the same motion the main-thread path computes — so it is sampled up front, `sampleRate`
a second (default 60, at most 600 a run), and handed over as the fewest of those samples whose
straight lines stay within 0.2% of each axis's range of the rest: a straight tween is two keyframes.
Every keyframe costs the browser to parse and to evaluate each frame, so a long, winding run costs
the compositor what a short one does not.

The animator's clock stays the authority, though a handed-off run asks it for no frames: while only
such runs play, the animator counts the time since its last frame whenever its clock is read, and
the browser animation's `finish` asks for the one frame that ends the run. Each run's `playbackRate`
and `startTime` are set from its own clock, its rate, and the document-timeline time the animator's
clock stands at. A pause, resume, time scale or reversal, by handle, key, or animator, places it
again at once, and after any frame the animator compares its clock with the pace the browser kept
and places every run again past half a millisecond of drift: a seek or ramp of an outside clock, or
time spent hidden, which the browser counts and the animator does not. The animator writes the last
value inline before it cancels the browser animation, and a cancel commits where the run stands, as
any cancel does.

When another animation or a hold starts on a handed-off target, or `target.commit` writes it, the run
is taken back: the browser animation is canceled, and the rest of the run carries on on the main
thread under the run's handle and `cancelKey` — a spring or coast as physics from its position and
velocity, a tween along the rest of its path — so the two add with no jump. Played backward past the
point it was taken back, it ends there. A physics handle's `setTarget` and `setVelocity` re-sample
from where the run stands and stay on the compositor.

Scene nodes cannot be handed off. The renderer draws every node, and the HUD, into one canvas
on the main thread each frame; there is no layer per node for the compositor to move, and no browser
API animates a value inside a WebGL or WebGPU draw. Their animations keep their main-thread cost.

What the compositor buys is independence from the main thread, not headroom for any count. Every
handed-off element is a layer of its own, and the compositor's cost per layer is higher than the
main thread's per element: in headless Chromium on an M3 Max (`tests/perf/compositor-handoff.spec.ts`,
runs in `tests/perf/recorded/compositor-handoff-2026-11-06/`, 2026-11-06), 4,000 elements moving and
fading drew 60.0 fps on the main thread and 59.8 on the compositor with nothing else to do, and at 6,000 the compositor
drew 36.6 against the main thread's 54.8. With the main thread busy 8 ms of every 16 on other work,
the main-thread path drew 52.7–55.4 fps at 4,000 and the compositor 59.3–60.6. While runs are handed
off, any main-thread frame — a `requestAnimationFrame` of the app's own — still restyles every
animated element, which held the page's own rate to 32–47 fps at 4,000.

## Clip

A timeline's tracks hold functions and live targets, so a timeline is not data. A
**clip** is one that is: `{ version: 1, tracks, duration? }`, with keys, easings by
built-in name or bezier points, and a name wherever the live timeline holds a
function or a target.

| In a live track | In a clip | Resolved by |
|---|---|---|
| `target` | `target: 'pose:box'` | `ClipBinder.target(name)` |
| `interpolate` | `interpolate: 'oklab'` | `ClipBinder.interpolate[name]` |
| a function `weight` | `weight: 'fade'` | `ClipBinder.weight(name)` |
| `axes`, by name or by index | `axes: ['armL', 'foreL']` | nothing: the track's target answers its own names |
| an event's `fire` and `book` | `name`, with `data` | `ClipBinder.event(name, data)` |
| a function easing | its built-in name, or `{ bezier }` | nothing: both are data |
| a typed array in a key's value, as a `Path` has | `{ __ta: 'f32', data: [...] }` | nothing: `bindClip` reads it back |

`bindClip(clip, binder)` answers what `animator.timeline` takes, and `toClip` reads a
live timeline back, an edited one included, because a live track keeps its names
(`targetName`, `interpolateName`, `weightName`, an event's `name`). `sceneClipTargets(scene, { rigs })`
is the binder's `target` for a scene: `pose:<node id>` and `rig:<name>`. A track over
part of a rig names joints as its `axes`, so it holds the same joints after the skeleton's order
changes. A target whose axes have no names takes `axes` as numbers. A track that
moves something else gets a target of its own from `createTarget`; a clip holds no
`onTick`.

## Rig and skin

A **rig** is a `Skeleton`, joints in a parent chain, bound to scene nodes by
`bindRig` or `useRig`. Its pose is one animation target, `rig.target`, and each
frame it writes what that target shows through pose overrides. It moves nodes in
two ways:

| Option | What follows a joint | What the rig writes |
|---|---|---|
| `bindings` | A whole node, rigidly | The override's `pose` |
| `skins` | Each point of a path, by weight | The override's `path`, and its `pose` as that path's bounds |

A **skin** is one weight array per joint name, indexed by point: every coordinate
pair of the path's `coords`, curve handles included. Each point goes where each of
its joints' motions since the bind pose would carry it, averaged by weight
(`skinPath`, in `@weasel-js/animator` with the rest of the scene-free rig code), so one outline flexes at a joint where bound nodes hinge. The fill,
the stroke, picking, and the selection box all read the bent path, and so does a
node that derives from the skinned one, as its dependency's `path`. `autoSkin`
makes a skin from each point's distance to the bones; a joint with no child gets
no weight, so a limb needs an end joint.

A rig can also live in the scene. A node holds the skeleton in `data.skeleton`,
its joints relative to that node's box, and the nodes under it hold `data.skin`
or name a `data.joint` to ride whole. `useRigNode` binds from those and binds
again when they change, keeping its target and what is animating it. When the
joints themselves change it has a new target, which shows what was animating the
old one on every joint both name, and `@weasel-js/rig`'s bone and weight tools edit them on
the canvas, one scene op per edit.

The blend runs on the CPU over the path's own points, and the renderer is handed a
new path each frame the rig moves. It is not done on the tessellated mesh or in a
vertex shader, because a stroke is a ribbon rebuilt from the path and picking reads
a path, so this is the route where everything a node shows agrees.
The blend itself is about 1% of the cost and tessellation is the rest:
measured in Node on a closed loop of cubic segments with a 3px round-joined
stroke, 24 anchors cost 0.13 µs to blend, 7.9 µs to tessellate the fill, and 18.1 µs
to rebuild the stroke, and 200 anchors cost 1.03, 71.0, and 72.2.

Before relying on it:

- The rest path is read when the rig is bound, and the tools edit the rig as it
  rests.
- A node clips its children only when it declares a clip (`clip: 'outline'` or
  `clipFromPose`), so a limb bending past the rig node's box is drawn whole.
- Editing a skinned path's points keeps its weights with them: the anchor edit actions and
  the pen write `data.skin` in the same undo entry as the path. A new point takes weights
  between those of the anchors either side of it, by its distance to each, and a point drawn
  past an end takes the end's. `editAnchorSetTracked` answers where each point of an edited
  path came from and `remapSkin` applies that to a skin, for an edit made some other way.

## Descriptor

`PoseDescriptor<TPose>` projects an arbitrary `TPose` onto the kit's
rect-driven machinery:

- `getBounds(pose) → { x, y, width, height }` — AABB.
- `remapBounds(pose, src, dst) → pose` — affine remap on resize.
- `fromBounds(bounds, template) → pose` — a pose filling `bounds`.
- Optional: `translate` (move and snap), `lerp`, and the rotation trio
  `getRotation`, `supportsRotation`, `withRotation`, `withTransform`.

`RECT_POSE_DESCRIPTOR` is the identity for rect poses; `pathPoseDescriptor`
is the implementation for `Path`. `<SceneCanvas poseDescriptor>` gives the
canvas's actions the descriptor; `<SceneCanvas geometry={{ pickEvery,
boundsOf }}>` overrides hit-testing and bounds. See [extending.md](./extending.md).

## Op

An **op** is an invertible mutation:

```ts
interface Op {
  apply(adapter: unknown): void | boolean | 'noop';   // false or 'noop': nothing changed
  invert(): Op;
  label?: string;
  coalesceKey?: string;
}
```

Constructors are exported by `@weasel-js/core/ops` (`import * as ops from '@weasel-js/core/ops'`):
`ops.setPose`, `ops.insert`, `ops.delete`, `ops.setSelection`,
`ops.reorder`, etc. Every gesture and action hook produces ops on
commit; `dispatchApplyBatch(adapter, ops, label)` calls
`adapter.applyOps?.(ops, label)` if available, otherwise applies each op
directly against the adapter.

**Transient** ops apply via `adapter.applyOps(ops)` with no label — no history entry.
Selection-only changes (e.g. marquee result) are transient by default.

A **scene edit pass** (`scene.addEditPass(pass, { order })`) hears what each
live edit did — the ids it added, removed, posed, re-parented, reordered among
their siblings, changed the data of, and changed another field of (a layer, a
flag, a declared field), and the document-value keys it set — once the edit's own mutations and
the arrival handler have run, and answers with ops that join the same undo
entry. Passes run by ascending `order` (default 0), ties in the order they were
added, and each hears what the passes before it wrote. A pass runs once per
edit, so its own writes and later passes' never re-trigger it, and undo, redo,
and history replay never run any. Diagram's obstacle-avoiding routing stores
its routes this way, at `DIAGRAM_PASS_ORDER.avoid`.

## Ongoing handle

An action with `invoker.timing: 'ongoing'` opens a gesture: `start(ctx)`
returns an **`OngoingHandle`** that the dispatcher pumps with `onMove` and
closes exactly once via `onEnd(ctx, 'commit' | 'cancel')`. The handle is
stateful but pure — it doesn't touch the DOM. It exposes its in-flight visuals
through optional methods the canvas reads each frame:

```ts
interface OngoingHandle {
  kind?: string;                      // 'move' | 'marquee' | 'lasso' | … for chrome rules
  onMove?(ctx): void | 'pass';              // 'pass' hands the drag on
  onEnd?(ctx, reason: 'commit' | 'cancel'): void;
  previewIds?(): Iterable<string> | null;   // displaced nodes → preview-ghost layer
  previewPose?(id): unknown | null;         // absent: the node's effective pose
  previewData?(id): { base: unknown; value: unknown } | undefined;
  previewAdds?(): Iterable<ProposedNode> | null;  // nodes the commit would add
  previewHidesSource?: boolean;             // false for clone: original stays put
  overlay?(): OngoingOverlay | readonly OngoingOverlay[] | null;  // non-ghost chrome (marquee rect, lasso polyline)
}
```

`previewIds` / `previewPose` / `previewData` feed `usePreviewGhostLayer`, which
assembles a synthetic node per id and draws it through the scene slot, and
`publishPreviews`, which shows them to the scene's other readers as overrides. A
transform — move, resize, rotate — publishes its poses to the scene's pose
overrides rather than on the handle, so its ghost and its selection chrome read
them through `effectivePose` like every other reader. For a data proposal, `base` is the
node data the gesture used to build `value`, whether read at the press or read live.
`overlay()` feeds `useDispatcherOverlayLayer` for gestures that displace
nothing but still need feedback. Sources compose first-non-null per axis.
`getActiveAction().kind` is how chrome-visibility rules ask what's in flight.

## Layer

A `RenderLayer<TData>` is a named draw function. The `layers` prop on
`<SceneCanvas>` is a map of slot name → value:

- **Standard slots** (canonical order): `grid`, `cellHighlight`, `scene`,
  `selectionOverlay`, then `pathEditingOverlay` and `dispatcherOverlay` (the
  marquee, lasso and polyline in flight). `scene`, `selectionOverlay`,
  `pathEditingOverlay` and `dispatcherOverlay` take a config the canvas builds
  the layer from (`{ drawOne, ... }` for `scene`, `{ style }` for the two
  overlays); `grid` and `cellHighlight` take a pre-built
  `{ layer }` (`createGridLayer`, `createCellHighlightLayer` from
  `@weasel-js/guides`). Any of them takes `{ layer }` in place of its own, or
  `null` to suppress it.
- **Custom layers**: any other key. Value is `{ layer, after?, before? }`
  with a `RenderLayer` and an optional anchor slot for ordering.

```ts
layers={{
  scene: { drawOne: (node, pose) => { /* ... */ } },
  hud: { layer: hudLayer, after: 'selectionOverlay' },
}}
```

See [extending.md](./extending.md) for custom-layer details.

**Hit-test channel.** A registered layer may declare an optional `hitTest(worldX, worldY, data, view, dims, isVisible?): LayerHit | null`, consulted on pointerdown. Registered layers are walked top-down (last-registered first) by `CanvasExtensionApi.hitTestExtras`; `<SceneCanvas>` folds that walk — plus its own selection chrome — into the `affordanceAt` thunk it hands the gesture dispatcher. A hit reaches actions as an `AffordanceHit` (kind `layer:<id>` for a registered layer, carrying whatever the layer resolved as its `payload`), and the layer's owner claims the gesture with a binding whose `target` predicate matches that kind. This is how chrome stays hittable regardless of which tool is active — see `@weasel-js/hud` for the worked example.

**Command caching.** A layer may declare `deps?: (data, view, dims) => readonly unknown[]`. When a `LayerCommandCache` is supplied to `drawLayers` (Canvas owns one), a layer whose deps come back `Object.is`-equal to the previous call reuses its previous `DrawCommand[]` instead of calling `draw` again. A layer without `deps` rebuilds every frame. This skips rebuilding the command tree, not GPU dispatch — every layer is still submitted to the renderer each frame regardless of caching.

Returned command trees must be treated as immutable: a cached tree is handed to the renderer again on later frames, so mutating one you previously returned corrupts the cache silently rather than erroring. World-space layers are protected against a stale `view` — `drawLayers` computes the `viewToMat3(view)` group wrap fresh outside the cache — but screen-space (`space: 'screen'`) layers are not; if `draw` reads `view` or `dims`, include them in `deps`. And an `id` must name the same logical layer across frames, since the cache is keyed on it.

## Page

A paged document is one scene whose pages are nodes, so one view, one history, and one selection serve all of
them (`packages/core/src/core/pages/`). The **page run** is a root group laid out by `pageRunLayout`, its pages in a
column or a row with a gap; each **page** is a group under it whose pose is its rect, which frames what is on it
(local coordinates, origin at its top-left) and clips it (`pageClip`). What is on a page is its child: membership is
the tree. `createPageRun` makes a scene paged, `isPaged` and `pageRunOf` ask whether it is, `pageIdOf` names the
page a node is under, and [taxonomy.md](./taxonomy.md#page) says how pages, followers, the pasteboard and paging
relate.

The page edits keep their names over the nodes: `pagesOf` and `placedPagesOf` read the run as a page list and its
layout, `setPages` replaces it in one undo entry, and `addPage`, `removePage` (which deletes what is on the page),
`movePage`, `resizePage`, and `renamePage` are built on it. A page's content moves with it for free. A page's `meta`
holds what other packages keep on it, each under its owner's key (diagram-formats keeps a graph page's notation and
layout under `'diagram:graph'`); every edit carries it with the page. `layoutPages`, `pageAt`, `pageHolding`,
`pageInView`, `fitViewToPage`, and `createPagesLayer` work on the placed list. `PageTabs` in `@weasel-js/ui` is a strip of
tabs over any page list.

Specs built in world space go onto the pages with `addOnPages`, or `placeOnPages` once added, each root into the
page under it in that page's frame; `setPages` does the same for what a Continuous scene holds when it makes the scene
paged. A scene saved while its pages were the `core:pages` document value converts on load (`adoptLegacyPages`).

## Affordance

A reusable piece of interactive chrome: an `Affordance` lists its regions for a `ChromeState` (`regions(state)`), each with a shape in its target's local frame, an optional paint, and the `hitKind` a press on it reports, so paint and hit-test come from one declaration. Chrome (selection handles, rotation handle, anchor dots) is built from affordances rather than reimplementing the paint and hit-test logic inline; `composeAffordanceLayer` turns a list of them into one registered layer. The kit ships `createCornerResizeAffordance` and `createRotationAffordance`; both read state from a kit-built `ChromeState` object so the affordance code stays pure (no React, no scene access).

**Visible chrome is hittable independent of the active tool.** The hit-test walk runs once per pointerdown and the result rides the gesture as `InvocationCtx.drag.affordance`; a corner-handle drag fires the resize action even when a non-select tool is active. A hit is a claim, and a claim of `strength: 'exclusive'` bars every binding whose target doesn't consult the affordance — so chrome is never mistaken for a body pick and the gesture reaches whatever owns it, without each tool having to decline chrome by hand.

## Interaction

Everything the user does to the scene is an **interaction**: a
[gesture](#gesture), the form the input takes, bound to an [action](#action),
what to do with it. Actions live under
`packages/core/src/interactions/actions/`, whether one fires once (Esc, Cmd+A,
arrows) or runs for a whole drag (move, resize, insert); the input primitives
live under `packages/core/src/interactions/gestures/`.

Same adapter, same op pipeline, same undo history. The split is about
*how the input arrives*, not about what the code can do.

## Gesture

A **gesture** is a form of input: a click, a drag, a wheel turn, a keystroke,
a pinch, a hover. It says how input arrives and nothing about what happens
next. Move, resize, rotate, insert, area-select, clone, and edit-anchors are
[actions](#action); a binding pairs one with the gesture that drives it, and
the pair is an [interaction](#interaction). [taxonomy.md](./taxonomy.md#gesture)
lists every gesture kind.

An action a drag drives is *ongoing*: it has a start, a move per frame, and an
end or a cancel.

A **behavior** is a small composable extension to an ongoing action that
refines the in-flight pose and/or supplies commit ops:

```ts
interface ActionBehavior<TPose, TProposed, TMoveResult> {
  defaultTransient?: boolean;
  onStart?(ctx): void;
  onMove?(ctx, proposed): TMoveResult | void;
  onEnd?(ctx, end): Op[] | null | void;
  onCancel?(ctx): void;
  onSettled?(ctx, committed): void;
}
```

Behaviors run in array order; later ones see refinements from earlier ones.
`onEnd` returns: `Op[]` to commit, `null` to abort, `undefined` to fall
through. `onCancel` runs in its place on a canceled gesture, and `onSettled`
runs after either, once the document holds the result. `ctx.scratch` is per-gesture mutable state. `defaultTransient`
makes a move, resize or rotate commit without a history entry unless
`transient` is set explicitly. See [extending.md](./extending.md) for writing one.

Built-in behaviors: `snapToContainer(...)`, `snapBackOrDelete(...)` and
`swapOnDrop(...)` for move; `clampMinSize` for resize. A clone drag takes the move behaviors that
only reshape the translation, as `CloneBehavior`. Snapping is not a behavior:
every snapping action asks the `snap` dep's session, which ranks every snap
source together, before its behaviors run — see [snapping.md](./snapping.md).
The grid, guide, alignment and spacing sources are in `@weasel-js/guides`.
Marquee area-select is unconditional — it is
`areaSelectAction`'s built-in behavior, not an opt-in one.

## Action

An **action** is a unit of user intent — delete, move, undo, align — declared
as a static descriptor and registered into the Actions Registry. Actions are
not hooks. A descriptor says what it does (`invoker.run`), what state it needs
(`requires`, resolved from the dep registry at dispatch time), when it's
allowed (`eligible` / `enabled`), and how it's reached by default
(`defaultBinding`):

```ts
export const deleteAction: Action & { requires: string[] } = {
  id: 'delete',
  label: 'Delete',
  defaultBinding: [{
    spec: { kind: 'key', key: ['Delete', 'Backspace'], phase: BETWEEN_GESTURES },
    opts: { id: 'delete.key' },
  }],
  eligible: { capability: 'scene.edit' },
  requires: ['scene', 'selection', 'applyOps'],
  invoker: { timing: 'immediate', run: (deps) => { /* … */ } },
  enabled: deleteEnabled,
};
```

`useStandardActions` registers the kit-standard set into the surrounding
`<ActionsProvider>`; `<SceneCanvas>` registers the same set for you, leaving out whatever
its `features` presets and tools do not name. Actions reached by a
pointer gesture (`move`, `resize`, `insert`, …) are the same kind of object —
an `ongoing` invoker whose `start` returns an [ongoing handle](#ongoing-handle)
rather than a one-shot `run`.

Imperative callers — a toolbar button, a command palette — use
`registry.trigger(id, params)`, which resolves deps exactly as a gesture
would, so there is one commit path and undo/coalescing behave identically. See
[hooks.md](./hooks.md) for the full action table and default keybindings.

### Keyboard activations are actions

Tool-switch shortcuts (`V` → Select) and held-key activations (Space → Hand)
are registered as actions in the actions registry, not as fields on
`ToolDef`. Two factories produce them, `toolActivate.ts` in
`packages/core/src/interactions/actions/defaults/` and `toolOffhand.ts` in
`packages/routing/src/interactions/actions/`:

- `createToolActivateAction(bindings)` — single parametric action registered
  under id `tool.activate`. Its `defaultBinding` is a `BoundGesture[]` with
  one entry per tool; each entry carries `opts.params.toolId`. The invoker
  reads `params.toolId` and calls `activeTool.setActive(toolId)`. Imperative
  callers (palette, toolbar) reach the same effect via
  `registry.trigger('tool.activate', { toolId })`. Build entries with
  `buildToolActivateBindings(specs)`.
- `createToolOffhandAction(bindings)` — single parametric action registered
  under id `tool.offhand` for hold-to-engage hotkeys (e.g. Space-for-hand).
  `defaultBinding` is a `BoundGesture[]` of `keyHeld` specs, each carrying
  `opts.params.toolId`. On `start` the invoker pushes the tool id onto the
  active-tool context's hotkey stack; `onEnd` pops it. While the key is held
  the press is in flight (`dispatcher.inFlight()`), and its channel moves
  through the same `[initial]` → `[engaged]` → `[initial]` lifecycle a drag
  does. Build entries with `buildToolOffhandBindings(specs)`.

A tool's activation key is the `keybinding` on its `ToolDef`, the built-in tools'
included; `useKeybindings` (`packages/core/src/tools/useKeybindings.ts`) appends an
entry for each to the consolidated `tool.activate` action's bindings. Held-key
engagement is not wired there: a tool declares `hotkey` on its `ToolDef` — `'space'`, a modifier, or
any other key such as `'o'` — that becomes `eligibility.offhand`, and assembly
registers the consolidated `tool.offhand` action from the declaration. A tool
that is only ever held sets `presentation.hide` to stay off the palette.

A `keyHeld` binding is an edge — a press opens an invocation, the release
closes it — and a key only reaches it if the binding wins the route. A game loop
asking "is Left down this step?" wants neither: `useKeyState()` /
`createKeyState()` poll which physical keys (`KeyboardEvent.code`) are down,
whatever the bindings claim, and `take(code)` hands out each fresh press once.

### Hover cursors predict the drag route

While no gesture is in flight, the dispatcher's hover-cursor pump (in
`useGestureDispatcher`) resolves what the pointer is over on every
pointermove and writes a cursor override to the canvas. Precedence:

1. **Affordance hits** — `buildAffordanceAt` stamps `AffordanceHit.cursor`
   on its hits (resize corners → a `resize` glyph turned to the corner, rotate
   ring → a `rotate` glyph, with `nwse`/`nesw-resize` and `grab` as fallbacks);
   a declared cursor wins outright.
2. **Predicted action** — otherwise the pump asks
   `Dispatcher.resolveOnly(...)` which action a drag starting here would
   route to (the same specificity-sorted, `enabled()`-gated walk a real
   pointerdown takes) and applies that action's optional `Action.cursor`.
   E.g. `viewport.dragPan` declares `cursor: 'grab'`, so empty canvas shows
   the open hand whenever pan would actually win the drag — including when
   a higher-specificity marquee binding falls through because its deps
   aren't wired.
3. **Tool base** — no override; the active tool's `Tool.cursor` shows. The
   canvas's cursor sink (`CanvasExtensionApi.cursorSink`) holds both and is the
   one writer of the element's `cursor` style, so clearing an override puts
   the tool's cursor back.

Give a consumer action a hover hint by declaring `cursor` on its
descriptor — no pump wiring needed. Because prediction runs `enabled()`
but cannot run the invoker, keep `enabled` truthful for actions that
declare a cursor: an action that matches but bails inside `start()` (the
empty-handle pattern) will still show its cursor.

Modifier and hotkey changes (e.g. holding Space to engage the hand tool)
re-run the prediction at the last hover position, so the cursor re-routes
without pointer movement.

Inspector surfaces (the ToolPalette's shortcut chips, the HotkeyTrigger
detail view) read from the action registry — there is no per-tool
keybinding field driving them. The `keyHeld` gesture has a first-class
descriptor in the route grammar (alongside `keyDown` / `keyUp`), so route
strings like `[*:initial] keyHeld(Space)` parse, format, and render in
the inspector exactly like other gestures.

### What a feature builds from the canvas

Most of a preset is data: actions, bindings, chrome ids, layers. What has to be made from the canvas it runs on
comes from two more roles, which is how an editing layer hands a canvas its select tool, its shape tools and its
selection without the canvas building any of them in:

| Role | Called with | Gives |
|---|---|---|
| `build(ctx)` | `toolOptions`, and, read live, the canvas's scene, adapter, pose descriptor, pickers (`ctx.pick`), selection and `selectTool` options | `tools` the preset offers by id, and `contributions` |
| `selection(store, options)` | the scene's selection store and the options passed as `selection`, read live | the `SelectionApi` the canvas's tools and actions write through |

Neither is a hook. The canvas calls `build` once per preset and again only when `toolOptions` changes, so whatever
a tool needs at gesture time it reads from `ctx` then. A tool a `build`
offers is mounted only when something names its id: a preset's `tools` (alone or in a set such as
`SHAPE_TOOLS`), `defaultTools`, or a `tools` patch setting it `true`. A package adds its own `toolOptions`
keys by declaration merging on `SceneCanvasToolOptions`.

**`<SceneCanvas selection>` stays in core, typed by the contract, and editing fills it (2026-11-16).** The
selection is read across the viewer as well as written by editing: the scene keeps it on its history entries,
the canvas publishes it to a surrounding `SelectionContext`, the adapter answers `getSelection`, and the
chrome draws it. So core owns the contract: `SelectionApi` (declared in `@weasel-js/routing`), and
`SelectionOptions` and `SelectionFactory` beside it. An app handing a viewer the selection it keeps elsewhere
passes `selection` without loading editing, and editing's presets bring the factory that makes a canvas's own
selection answer clicks. Moving the prop to editing would have needed a second way to hand a canvas a
selection, one per package.

## Selection mode

Click policy belongs to the selection, not the canvas: editing's
`useSelection({ mode })`, or `<SceneCanvas selection={{ mode }}>` for
the selection a canvas's presets build when it is not handed one. Every editing
preset that writes the selection includes `presets.selection`, whose factory
(`createSelection`) builds it; a canvas with none of them keeps a selection
nothing it runs writes (`viewerSelection`), which the app, undo and redo still
move.

- `single` (default): a click replaces the selection with the clicked node,
  modifiers or not. It is a click rule, not a cap — a marquee, lasso,
  select-all or paste can still select several nodes.
- `multiple`: a click with the extend key (`extend`, Cmd by default, Ctrl off
  macOS) toggles the node in or out of the selection, and one with the range
  key (`range`, Shift by default) selects from the last node clicked to this
  one. On a canvas the select tool makes that every node a click there could
  select whose center lies in the box the two span.

Several selected nodes draw one union box whose corner handles resize the set,
whichever mode made the selection.

`<SceneCanvas selectable={false}>` is the canvas's own switch: nothing the
canvas does writes the selection — no click, marquee, lasso, action or tool.
The consumer's `SelectionApi` still writes, and the canvas draws what it holds.

## Picking

A click resolves against a node's **inked region**, not its pose box —
`<SceneCanvas geometry={{ picking: 'shape' }}>` is the default, and `'pose'`
is the opt-out. `shapeCoversPoint` (`canvas/shapeTrait/NodeShape.ts`) takes a pose-rect
hit and refines it with the painter's `findShapeSilhouette` +
`pathContainsPoint`, so the counter of a donut, the gap between the arms of a
compound path, and the empty middle of a U all fall through to whatever is
behind them. A painter with no silhouette keeps the AABB answer, so the
refinement can only ever tighten a pick.

Whether the fill counts at all comes from `NodeShapeEntry.ink(node, pose)`,
which returns `{ filled, outset, inset }` off cheap node fields — deliberately
*not* read back off `paint`, which may lay out glyphs on every pointer move.
`outset` and `inset` are how far the ink reaches either side of the outline,
which is per-side because a stroke's `align` decides which side it lands on.
The fill test only runs when the painter fills; either way `shapeCoversPoint`
ORs in `strokeHitTest` at that side's reach plus `tolerance`, so an outlined
rect is grabbable by its outline and a bare line — zero area, unpickable by
any fill test — is grabbable along its length. `tolerance` is
`geometry.pickTolerancePx` (screen px, default 4, converted against the live
view), because a hairline is a sub-world-unit target no pointing device can
hit; the pose-rect pre-filter grows by the same amount or it would reject
outline hits before the refinement ran.

Off the `SceneCanvas` path, editing's `useSelectTool({ leafPicking, pickTolerance })`
is the same behavior with a world-unit tolerance. Both scene pick paths agree.

## Visibility index

A scene says which nodes each change reached, and the indexes over it update those nodes alone, so a
frame of a culled view costs what is on screen and an edit costs what it touched.

**The feed.** `scene.changesSince(token)` answers the node ids touched since an earlier call, the
containers whose children changed (`null` for the roots), and whether the render order moved. Every kit
op notes the ids it names in a bounded journal (`core/scene/store/touchJournal.ts`, 4,096 entries); a read
widens them to each node's descendants, the nodes deriving from it, and any container hugging its
children above it. Pose previews and scroll are read per session by their generations, so a drag
touches one node a frame. The answer is `'unknown'` without a token, past the journal's reach, after a
consumer's op (which names nothing), a layer-record or document-value change, a `loadState`, or a move
of an ambient generation (node memo, outside sources); a reader then starts over from the whole scene.

**The reach tree** (`canvas/reach/reachTree.ts`, exported as `createReachTree`) keeps two boxes per
node, `[min…, max…]` in any dimension: its own, and its reach, own ∪ every child's reach ∪ their images
under each copy the container paints. A touched node recomputes, then its ancestors, deepest first, and
a climb stops where a reach did not move. A container with 64 children or more keeps them in a BVH
(`WideChildren`), so asking which of them meet a region costs what it finds; it drops the BVH below 32,
and keeps its children's ranks through a removal and an arrival at its end. A container whose reach
lies inside the view hands back its children unasked. A node's tags (a layer bit, past 30 layers one
shared bit) say which regions of a query it is tested against; a region is a box, half-spaces or a ray.

Its readers:

| Reader | Box | Query |
|---|---|---|
| a culled scene walk (`sceneSubtreeCull`) | where the slot's `paintBounds` puts the paint, at its drawn pose | each painted layer's view of the screen rect |
| the scene pick index | `nodeBroadBox` | each layer's broad box, grown by the largest screen outset |
| kernel3d's pick index | the world's 3D box | a ray, or a screen rect's four half-spaces |

`buildSceneTree` takes the walk's filter as `prune`: a subtree that cannot reach the view is not
visited, so it emits no painter, no clip chain and no per-node wrapper group; the per-node cull still
judges each node walked, and children under a copy are walked whole. A screen-sized stroke widens a box
as the view zooms out, so paint boxes are taken at the view's scale rounded down to a power of two and a
tree is kept per octave (three at most). Bounds that read scale can declare `boundsShrinkWithZoom` when their box
at one scale also holds the paint at larger scales. Without the declaration, the index leaves scale-dependent boxes
to the exact per-frame cull. A group the default painter paints nothing for is placed at
its pose box (`defaultReachBounds`). A scene under 512 nodes is walked whole, where the walk costs less
than asking. The pick index still walks the first pick after a change the feed cannot name, and builds
on the next pick that finds the scene unchanged. The render worker's scene diff and `createPoseFeed`
read the feed too, serializing or comparing only the nodes it names.

What it costs and buys is measured in `tests/perf/README.md`, "A culled frame of a large scene" (2026-11-19).

## Level of detail

A node can draw differently by its size on screen. A **ladder** (`NodeShapeEntry.ladder`) is a
painter's representations, coarse to fine; a **rung** is one of them, shown from a size in device
pixels upward. Every node also has three built-in rungs: `full` (the painter's `paint`), `box` (its pose
box, filled, in place of its children) and `none` (nothing, children included). A node saves its own
thresholds in `node.lod` (`[{ as: 'none', fromPx: 0 }, { as: 'full', fromPx: 40 }]`), naming its
painter's rungs or the built-ins; it cannot add a painter. `<SceneCanvas layers={{ scene: { lod: {
collapseBelowPx } } }}>` gives every group without a ladder `[none 0, box 2, full N]`, but for a page
and the page run, which are structure: what is on a page draws at its own rungs however small the page is. A node with
none of these has one rung and draws as before.

| Where | What changes on zoom out |
|---|---|
| `kit:text` (text-tools) | `none` below 3 px of font size, `greek` gray bars per line to 6 px, glyphs from there; `{ px }` text stays full |
| a group under `collapseBelowPx` | its box in place of its subtree, which the walk does not visit |
| a diagram's container, pool or lane, and a body whose first row is a header | nothing below 4 px of its longest side, its box to 24, its outline with its header and title to 80, what it holds from there; a body with no header row always draws in full, and connectors keep the routes they have |
| an xychart's root (`registerPlotShape`, which `PlotView` calls) | while its values stand closer than 2 px, a summary in place of their marks: values binned along the category axis, each bin a band from its least to its greatest (a bar's from its baseline) and their mean, drawn solid (bars) or as a line. The title, the axes and a selected mark stay; a press lands on the chart and its handles are off. Other kinds of chart draw every mark |

**Picking a rung.** `buildSceneTree` asks its `LodWalk` for each node it visits, after the visibility
index admits it and before its painter runs, and hands the rung to `drawOne` as `ctx.rung`. The size is
`sizeOf(node)` (default the pose box's longest side; `kit:text`'s is its font size) times the plane
view's device pixels per unit. The rung moves only past hysteresis (`rungIndexAt`): up to rung *j*
once the size reaches 1.5 × its threshold, down off rung *i* below 0.67 × its own, so a zoom parked
on a threshold does not flicker. A rung that skips children stops the descent, so a collapsed group
costs one visit however large its subtree: the index prunes what is off screen, this prunes what is
too small.

A rung that skips children can keep some (`Rung.keeps`), as a container drawn as its header keeps its title: the
walk visits those alone, at their own rungs, and they are part of the node to a pick, a snap and an id frame. It is
told what is selected in the view. A rung that works something out for its node keeps it by `ctx.viewKey`, the view's own
object: the plot's summary keeps two bin sizes per plot and view, each a power of two in the plot's units.

An affordance asks `ChromeState.drawnNow()` before offering a node: it answers `null` for one the view does not draw.

**State.** Hysteresis needs what each node showed last frame, which differs per view, so a
`LodState` belongs to the view: `<SceneCanvas>` holds one, its scene layers write it (one map per scene
layer, replaced whole by each walk, so it holds at most what the last frame visited) and its point pick,
marquee and lasso read it. `<SceneViewCanvas lod>` holds one too, or writes the `lodState` it is given, for a pick
over that view. A render worker keeps its view's, and with each frame it paints sends the page every node whose rung
changed, for each node drawn at a rung other than a plain `full`, with whether that rung skips children
(`workerRef`'s `lodSkips()`); after a reset it sends the whole record, replacing the page's. `rungsNow` takes the
worker's rung for every node, one it did not name being full, so a pick there agrees with the worker inside the
hysteresis band too, for any rung; the size the page works out serves only before the first frame. A node the scene's
gates now keep from drawing itself has no rung, whatever the worker last drew. A render with no state
(`buildSceneViewCommands` without one, `renderSceneToPixels`) takes the rung each size reaches, which is
deterministic for a scale.

**In 3D** the size on screen depends on where a node is: `drawnNodes3d` (kernel3d) measures a world box's longest side by
`pixelsPerUnitAt`, the focal length over the depth of the box's nearest point, and hands the host's renderer each node
with its rung. The same `LodState`, on `World3d.lod`, is what its ray picks, marquees and snaps read.

**Fading.** A change of rung is made in one frame unless something says how long it takes: `Ladder.fadeMs` for one kind
of node, dropped under `prefers-reduced-motion`, or `lod.fadeMs` for everything a view draws, kept under it. The new
drawing fades in over the old, which then fades out from under it, so an opaque node never shows what is behind it on the
way. A translucent node's own paint is denser at the middle. Children drawn by both rungs paint once at full strength,
above both rungs' own paint and below their over-children paint. A child drawn by only one rung fades with that rung.
What is hit is the new drawing from the first frame, and what is on its way to nothing is not hit. The view keeps asking for frames while its record is
`fading()`, and a zoom back turns the fade round where it stands. A tile and an export show the settled rung.

A `<CanvasView>` draws the same layers through its own camera, so it has a record of its own inside the canvas's
(`LodState.within(viewId)`), and a press, a region select or a snap in it reads that one.

**What is drawn is what is hit.** The pick walk (`PickSource.lod`) passes over a node drawn at `none`
and any node inside a subtree drawn as one rung, and takes the collapsed group as one item even for a
query that leaves groups out. The GPU id pass needs nothing: a collapsed group's box is painted inside
its own `pickId` wrapper. Snapping asks the gesture's view each frame: a node it does not draw offers no edges, gaps,
angles or anchors, and one drawn as its box offers the box alone (`SnapCollect.drawnAs`). The scene, the selection and the layers panel are not views and ignore all of
this.

What it costs and buys is in `tests/perf/README.md`, "Level of detail" (2026-11-21).

## Tiled layers

A layer kept as a **tile pyramid** draws from square tiles of its pixels baked at power-of-two
scales in its own world space, so a zoom draws tiles it already holds, resampled, and bakes only what
is missing. `retain` keeps one layer's exact pixels under one transform; tiles survive any pan or zoom
at the cost of a 1 to 2× resample. A tiled layer is never retained.

**Opting in.** It is a view's choice, not the document's: `<SceneCanvas tiles={{ backdrop: {} }}>`
for a scene layer (also `layers={{ scene: { tiles } }}`), or `tiles: TileOptions` on a consumer
`RenderLayer`. A screen-space layer cannot tile and draws live with a warning; a layer with `effects` or commands that blend against the layer’s backdrop or read screen fragment coordinates draws live.

| `TileOptions` | Default | |
|---|---|---|
| `tilePx` | 512 | a tile's side in texels; each is baked with a one-texel gutter and sampled inside it, so neighbors meet with no seam |
| `maxLevel` | none | past it the layer draws live, so a deep zoom stays sharp |
| `floorTiles` | 2 | the pinned floor holds the layer's `bounds` in at most this many tiles a side |
| `fadeMs` | 160 | how long a tile fades in over its stand-in, and the view from one level to the next; 0 under `prefers-reduced-motion` |

**The parts.** `@weasel-js/tiles` holds the pyramid with no GPU in it: a scheme (the plane's keys are
`z/x/y`, a tile at level `z` covering `tilePx / 2^z` world units), a cache bounded by count (twice the
working set, at least 128) and bytes together, evicting the least recently drawn and never the floor
or a tile drawn this frame, and the frame planner. The renderer bakes (`renderer.tiles.bake` draws a
tile's commands into a pooled texture) and draws (`{ kind: 'tile' }`, staged in the batch's image
runs). Core's `TileHost`, one per renderer (`tileHostOf`), runs each tiled layer's pyramid inside
`drawLayers`: a bake is the layer's own `draw` under the tile's view, with `dims.bake` set so it culls to
the tile and records nothing for the view (its level-of-detail record, for one).

**A frame.** The level is the coarsest at least as sharp as the screen, `ceil(log2(px per unit))`,
held until `log2` passes a boundary by 1/16. A frame bakes, under the canvas's budget (10 ms and 4
tiles, always at least one when baking is enabled), the floor, then missing tiles on screen nearest the center, then stale
ones, then the level a zoom out lands on and a ring past the screen leaning the way the view moves. A
missing tile is drawn from the nearest held tile up to 8 levels above, sampling its part, with held
tiles up to 2 levels below drawn over that. When the screen and the floor would break the byte bound,
the screen drops a level. Layers waiting for bake time take turns receiving the first bake allowance.
While tiles are wanted and baking is enabled, or while tiles are fading, the host asks for another frame.

**A change of level.** The level on screen stays, its tiles resampled, until every tile of the next one
that was on screen when the zoom asked for it is in; then the whole view fades from one to the other, so
no part of it turns before another. Tiles a pan uncovers meanwhile are not waited for. A zoom back turns
the fade round where it stands, and one on to a third level waits for it to finish. A jump past the levels
stand-ins are searched in (8 up, 2 down) fades tile by tile instead. Once the fade is over, nothing of it
is left to ask for a frame.

Every fade is a mix: the quads over a point carry shares of it that add up to one (`TileDraw.alpha`,
`pass`), and the shares are added in a buffer of the layer's own (`isolate`, then `composite: 'lighter'`
for each pass after the first), so translucent paint neither doubles nor thins on the way. The buffer covers the
quads still fading and lasts as long as they do; a settled layer draws straight to the canvas.

**A costly tile.** A tile that would pass what the frame has left is baked in parts over several
frames (`renderer.tiles.begin(size)`: each part draws over a multisampled buffer the bake holds, and
`finish` keeps the whole), its stand-in drawn until then. Each part is a square of the tile, culled and
clipped to it, cut in four until it fits the frame by the level's measured cost, down to a
sixteenth of the side. That cost is a fixed part, which every draw pays again, and a rate per texel; a square
whose fixed part is most of its cost is cut no further. A level not yet measured guesses from the nearest one that was, four times a
texel's cost a level coarser; with none, its first part is a sixteenth of the tile. Damage on a
part-baked tile, or another tile coming first, starts it over. A bake prunes its walk by the
visibility index's tree at a coarser zoom when one is kept, rather than building one for its own
octave: wider boxes prune less but never wrongly, and a bake is drawn once.

**Planes.** A layer that moves against the camera keeps its tiles in its own plane's world
(`TileOptions.plane`: the view that plane is seen through), so a pan slides them and a zoom picks their
level by the plane's own scale. A parallax scene layer does, and so does a tiled source of
`createParallaxLayer`, which asks for the canvas's tiles with `RenderLayer.tilesWithin` and hands
`dims.tiles` to `drawOneLayer`. A layer holding a node clipped or copied by a container on another
plane draws live: what cuts the node moves against it, so no picture of it outlasts a camera.

A layer in a group whose composite changes uncovered pixels draws live while its on-screen tiles are missing or fading.

**Edits.** A scene layer's tiles are staled by damage: a reach tree of the host's own reports each
named node's own box before and after a change (boxing paint at 1/16 scale, so a `{ px }` stroke is
boxed as wide as it can draw), and every held tile those boxes meet, padded by a texel at its level,
goes stale. A change the feed cannot name stales every tile. A consumer layer's tiles go stale
together when its `deps` move, so its `deps` must not read the view. A stale tile keeps standing in;
while an edit goes on, the layer is drawn live over the tile spots on screen its stale tiles show in,
in place of every quad there, when those spots are at most a quarter of the screen's, and it rebakes
once the damage has held still for a frame.

What the scene's feed does not name is damage too: a node whose `alphaFor` answer moved (asked again
when it is another function, or when a `redrawOn` source notifies), one an animator paints over, and,
for every tile, an image, font or node shape that arrives after a bake that needed it. A node a gesture
would add (`scene.overrides.proposed()`) is baked into no tile, since tiles outlive the gesture: the
layer is drawn live over the spots it paints in (`TileOptions.over`) while it is proposed.

**Other views.** `<SceneViewCanvas tiles tileBudget>` tiles a detached view's layers the same way: its
walk leaves them out and puts each one, drawn from its tiles as the main canvas draws it, in its place. Tiles are textures of one
renderer, so every view bakes its own and has its own budget and byte bound, 256 MiB unless
`tileBudget.bytes` says less; they go with the view's renderer on unmount, and are baked again after a
lost context comes back. Each view also keeps its own damage feed, a reach tree over the scene. A render worker
(`<SceneViewCanvas worker tiles>`, `<SceneCanvas worker tiles>`) does the same through its renderer and its copy of
the scene; see `renderWorker/README.md`. A tile's pixels carry no ids, so an id read draws tiled layers live.

What it costs and buys is in `tests/perf/README.md`, "A tiled backdrop" (2026-11-21), other views' part
under "Tiled detached and worker views" (2026-12-16).

## Streaming scenes

A scene can be larger than memory holds, loaded around the view. A `SceneSource` names a `cellSize`
and answers `load(cell, signal)` with the nodes of one square cell of the world, each with an id
unique across cells. `streamScene(scene, source, opts)` (or `useSceneStream` in a component) follows
the view each `update(view, dims)` names, usually from `<SceneCanvas onViewChange>`:

- it wants the cells on screen nearest the center first, then a `margin` ring, then the cells where the
  view's last motion, `lead` frames ahead, would land;
- it loads at most `maxConcurrent` at once (4), aborting what the view no longer wants, an aborted load
  still counting against the cap until it settles;
- it adds a cell's nodes as it lands and removes them once the cell is dropped, at most `maxCells` (64)
  being held past what the view wants, the longest unwanted first.

A streamed node a recorded edit touches (moved, restyled, reparented, reordered, put on another layer, or deleted) is the document's from
then on: no drop removes it and no reload adds it again, so undo always finds it. Writing it back to the
source is its owner's business.

Both go through `scene.untracked`, so a pan records nothing in undo history; each add and remove is a
kit op naming its node, so the visibility index updates node by node from the touched-ids feed
rather than rebuilding (`streamScene.test.ts` pans 400 frames over 300 cells with neither). The loader
is `@weasel-js/tiles`' `TileStream` over a plane scheme a cell wide, so a 3D host streams its own cells
through the same priority and cap.

What it costs is in `tests/perf/README.md`, "A streamed scene" (2026-11-21).

## Tool

A tool is a list of `{ spec, actionId }` bindings that are live while it holds
the active slot, or while its `hotkey` is held. With the select tool active an
empty-space drag marquees; with a shape tool active it inserts. A canvas can
also have no active tool at all — `useTools({ registry })` with no `active` —
and run on ambient bindings alone.

## Putting it together

```tsx
import { SceneCanvas, useScene } from '@weasel-js/core';
import { createGridLayer } from '@weasel-js/guides';
import { useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';

type Swatch = { color: string };

const GRID = createGridLayer({ spacing: 20, bounds: () => ({ x: 0, y: 0, width: W, height: H }) });

function Editor() {
  const scene = useScene<Swatch, 'default'>({
    systemLayers: [{ id: 'default' }],
    initial: [
      { kind: 'mark', layer: 'default', pose: { x: 40, y: 40, width: 70, height: 50 }, data: { color: '#7fb069' } },
    ],
  });

  // No per-action wiring: move, resize, rotate, `transformAgain` (Cmd+D), and
  // `delete` (Backspace/Delete) are registered by the features named here.
  return (
    <SceneCanvas
      width={W} height={H}
      scene={scene}
      features={[presets.draw]}
      selection={{ mode: 'multiple' }}
      layers={{
        scene: {
          drawOne: (node, pose) => [
            { kind: 'path', path: { kind: 'rect', ...pose }, fill: { paint: { color: node.data.color } } },
          ],
        },
        grid: { layer: GRID },
      }}
    />
  );
}
```

The scene slot's `drawOne` returns draw commands for one node at its pose; it
does not draw into a 2D context. Leave the slot out and the canvas paints each
node from its `data` with `defaultDrawOne`.

## System registries

The kit maintains several **registry** data structures — keyed lookups that map string identifiers to kit-managed objects like fonts, tools, ops, and shader programs. Each registry has a distinct scope, lifecycle, and mutability story.

| Registry | Keyed by | Scope | Mutability | Where it lives | Reflection | Used by |
|---|---|---|---|---|---|---|
| **Fonts** | `family` → `weight\|style` | App (module) lifetime | Runtime-mutable; entries are idempotent | Module-global reflectable in `registerFont.ts` | `fontRegistry`; `listAtlasFonts()`; `listFontWeights(family)` | `WeaselRenderer`, text layout |
| **Font outlines** | `family\|weight\|style` | App (module) lifetime | Runtime-mutable; register / unregister | Module-global reflectable in `outline/registering/outlineRegistry.ts` | `fontOutlineRegistry` (notifies on load-state changes too); `listFontOutlines()` | `paintRuns` (above the size threshold) |
| **Tools** | Tool id string | Component lifetime, pinned at `useTools` call | Constructor-fixed (registry reference is live, but entries are set at hook call) | Hook return (`ToolsApi.registry`) in `packages/routing/src/tools/useTools.ts` | Implicitly — `registry` field is enumerable | Gesture dispatcher, tool palette UI |
| **Ops** | Op kind string (`kit:*` reserved) | Scene lifetime | Constructor-fixed via `ops` option; runtime additions via `scene.registerOp()` | Internal `Map` inside `createScene` closure | No | `Scene.undo()`, `Scene.redo()`, `scene.recordOp()` |
| **Op factories** | Op name string | Registry lifetime; one per host, or shared | Extension rules (below) | `OpRegistry` from `createOpRegistry` (`core/ops/registry.ts`), falling back to the kit's built-ins; `defaultOpRegistry` when a host names none | The registry itself | `History.restore()` and `scene.restoreHistory()` rebuilding serialized ops |
| **Scene function fields** | Registry key string | Scene lifetime | Constructor-fixed | `SceneRegistry` option on `createScene` / `loadScene` | No | `scene.toJSON()`, `loadScene()` serialization round-trip |
| **Actions** | Action id string | Provider lifetime | Runtime-mutable; registrants stack per id, per scope | Input-scope tree in `packages/routing/src/interactions/actions/ActionsProvider.tsx` | `registry.list()` + `subscribe()` | Command palette, keybinding dispatch |
| **Modes** | Mode id string | Registry lifetime | Constructor-fixed set; the active mode changes | `createModeRegistry` in `packages/modes/src/registry.ts` | `ModeRegistry.reflection` | Mode gating, `ToolPalette` |
| **Easings** | Easing name string | Module lifetime | Read-only (compile-time constant) | Named export `EASINGS` in `easings.ts` | Implicitly — plain object, enumerable by key | `useAnimator`, animation hooks |
| **Shader programs (source)** | Program id string | Module lifetime | Extension rules (below); `registerProgram` keeps its registration, `programSourceRegistry.register` returns the release | Module-global `ExtensionRegistry` in `registerProgram.ts` | `programSourceRegistry` | `WeaselRenderer.registerProgram()` |
| **Shader programs (compiled)** | Program id string, or a paint kind and the id of a program it declares | Renderer lifetime | Runtime-mutable; rebuilt on GL context restore | `Map` on each `WeaselRenderer` instance | No | `draw.ts` dispatch, `kind: 'shader'` draw commands |
| **Paint kinds** | `Paint` discriminant | App (module) lifetime | Runtime-mutable; `registerPaintKind` returns a disposer; overrides stack; a kind with a loader registers on first lookup | Module-global reflectable in `core/paint/paintKinds.ts` | `paintKindRegistry`; `listPaintKinds()`, `listGradientKinds()`; `usePaintKinds()`, `useGradientKinds()`, `usePaintKind(id)` in React | `draw.ts` fill dispatch, `paintToLocalUnits`, `<defs>` emit, `PaintInput`'s and `GradientEditor`'s kind bars, `withPaintKind` |
| **Stroke markers** | Marker id string | App (module) lifetime | Runtime-mutable; `registerMarker` returns a disposer; overrides stack | Module-global reflectable in `@weasel-js/stroke` | `markerRegistry`; `listMarkers()` | Stroke end-cap drawing, `markerCommandCache` |
| **Textures** | Auto-assigned `tex_N` id | App (module) lifetime | Runtime-mutable; `unregisterTexture` drops one | Module-global reflectable in `registerTexture.ts` | `textureRegistry` | `GLTextureCache`, `kind: 'shader'` uniform binding |
| **Canvas layers** | Slot name string | Component lifetime, fixed at render | Constructor-fixed (prop value at render time) | `LayersMap` prop on `<SceneCanvas>`, built into `<Canvas>`'s `CanvasLayers` | Implicitly — `Object.entries` over the prop | `<Canvas>` layer compositor |
| **Object-kind classifier** | Target kind string | — | — | — | — | Shipped as the routing trait: `createNodeRouting` and `NodeRoutingEntry` |

**Fonts** (`packages/font/src/registerFont.ts`) use a two-level Map — outer key is the font family, inner key is `weight|style` — so `resolveFontVariant` can walk the fallback chain within a family without scanning everything. Idempotent: re-registering an existing variant is a no-op.

**Font outlines** (`packages/font/src/outline/registering/outlineRegistry.ts`) are a *third glyph tier*, not a fourth font registry: they never resolve a family on their own, they only replace how an already-resolved glyph is painted. Above `OUTLINE_MIN_SCREEN_PX` on-screen pixels, a face with registered outlines renders as tessellated geometry — exact at any zoom, and an ordinary path, so it takes gradient and pattern fills. Deliberately a flat `family|weight|style` map with **no** fallback chain: substituting a nearby variant would paint the wrong weight at the right advances, which looks worse than the distance field it replaced, so a miss declines and falls back down the tier ladder (outlines → canvas SDF → baked atlas) instead.

The ladder's ordering rule: **each tier answers only "can I paint this glyph, right now?"** Loading is asynchronous everywhere (`fetch` for a URL, `queryLocalFonts` behind a permission for machine faces), so a tier that cannot answer yet answers `null` and the next one draws. `subscribeGlyphReady` (`packages/font/src/glyphReady.ts`) is the shared signal that a later frame can do better — both the deferred SDF bakes and the outline loads fire it, and `<SceneCanvas>` subscribes once.

**Tools** (`packages/routing/src/tools/useTools.ts`) — the `registry` prop passed to `useTools` is held in a ref so new object references re-read cleanly each render. Tools not in `registry` can still appear in the `ambient` array (always-on tools); `ToolsApi.has(id)` checks both.

**Ops** (`packages/core/src/core/scene/ops/opTable.ts`) — the internal `handlers` Map is seeded with the kit's own `kit:*` ops at construction time, then consumer ops from `UseSceneOptions.ops`, then any later `scene.registerOp()` calls. `kit:*` kind strings are reserved; consumer ops that try to use the prefix throw at registration time.

**Scene function fields** (`SceneRegistry` in `packages/core/src/core/scene/nodeFields/sceneRegistry.ts`) — a separate registry from ops. Its sole purpose is serialization: `clipFromPose`, `copiesFromPose`, `derivePath`, `derivePose`, and `layout` are functions and can't travel through JSON, so `scene.toJSON()` replaces each with a string key and `loadScene()` restores the function from the registry. A new function field is a row in `NODE_FN_FIELDS` (`nodeFnFields.ts`) plus its entry in `SceneRegistry`.

**Actions** (`packages/routing/src/interactions/actions/ActionsProvider.tsx`) — the only registry backed by React context. Entries are owned by components (registered in `useEffect`, cleaned up on unmount). `register()` returns its own release; registrants for one id stack, newest live, so hot-module replacement doesn't orphan stale entries.

**Easings** (`packages/geom/src/easings.ts`, re-exported by core) — not a registry in the dynamic sense; `EASINGS` is an `as const` object, read-only to the type checker though not frozen. `SPRING_PRESETS` follows the same shape for the four named spring curves.

**Shader programs** split across two levels. The module-level source registry (`registerProgram.ts`) is GL-context-agnostic, shared across all renderers, and follows the extension rules above. Each `WeaselRenderer` instance maintains its own compiled-program registry (`programRegistry`), rebuilt from source on GL context restore. This mirrors the font registry pattern: fonts store `ImageBitmap` at module scope; each renderer's `GLTextureCache` handles the per-context upload.

**Paint kinds** (`@weasel-js/paint-kinds`, `packages/paint-kinds/src/paintKinds.ts`) are what make `Paint` open: a registered kind draws, converts between the bounds and pose frames, and serializes with no kit edits. The entry is one object, but its slots are consumed in three places — the renderer keeps its own registry (`renderer/paintKinds.ts`) of the draw slots alone, and `registerPaintKind` hands every entry to it — so each layer consults the registry for a kind it does not recognize and otherwise runs its own branch — a built-in kind's render slot lives in the GL renderer and its serialize slot in `@weasel-js/svg`, neither importable from core without inverting a package dependency.

A kind can also load on demand. `registerPaintKindLoader(id, load)` declares one whose code stays out of the bundle until something looks it up: the first `getPaintKind` miss starts `load`, which resolves with the entry, and the registry registers it. Until then the kind is unknown everywhere — the renderer draws nothing for its fills — and the registration's change notice is what `<SceneCanvas>` repaints on, the same way a late image or glyph repaints it. `mesh-gradient` is the kit's own lazily loaded kind; importing `@weasel-js/paint-kinds/mesh`, or anything from `@weasel-js/core/mesh`, registers it synchronously instead. A lazily loaded module must import nothing the package's main entry also reaches: esbuild with code splitting loads every module a dynamic chunk shares with an entry's graph along with that entry, so paint-kinds' index never imports the mesh kind, and `npm run check:treeshake` bundles with both esbuild and rolldown. `warmPaintKinds(kinds?)` loads ahead of the first frame, and a synchronous path that cannot wait for a load — `renderSceneToPixels`, `serializeSvg` — needs it awaited first. A headless render also draws no text from a font atlas still loading, so it awaits `warmRender({ render: args })`, which builds the render's commands the way the render will, reads off them the faces and paint kinds they draw with (`renderNeeds`), and loads only those — an unrelated font that fails to load cannot fail the capture.

`Paint` itself stays a closed union — opening its discriminant would widen every built-in member and break the narrowing the kit's own branches depend on — so a registered kind declares its own interface and passes it through `asPaint`. The render slot is `bind` rather than `draw` because a caller owning its own stencil state (an inner/outer-aligned stroke, an even-odd fill) has to issue its own draw call. A kind's shaders are declared on the entry as `programs` and belong to that registration: they are never in the `registerProgram` source registry, so another kind, an override, and `registerProgram` can each hold other source under the same id. `bind` names one of them, or a registered program the entry lists in `registeredPrograms`, and it compiles into each renderer on first use, so a kind registered after a renderer exists still paints.

**Textures** (`packages/renderer/src/textures/registerTexture.ts`) — entries are keyed by auto-assigned opaque ids (`tex_N`), not caller-chosen names, so collision is impossible. The `TextureHandle` returned by `registerTexture()` is what callers pass as a `ShaderUniform` value. A texture lives until `unregisterTexture(handle)`, after which every renderer frees its GL copy on its next frame; the image itself is the caller's to release.

**Canvas layers** — the `LayersMap` prop is not a traditional registry but fits the pattern: it maps string slot names to layer configs, the compositor enumerates them at render time, and custom entries declare ordering via `before?` / `after?` anchors. Scope is per-`<Canvas>` instance; the map is treated as immutable for a given render pass.

Their lifecycles differ — module-global vs. scene-scoped vs. React-context vs. component-prop — so each keeps its own validation, fallbacks and lifecycle (fonts' variant fallback, ops' `kit:*` reservation). Their storage is one shape: every kit registry keeps its keyed entries in `createReflectable` and hands out its reflection, so a debug overlay or a conflict check walks any of them the same way (ruled 2026-11-16). That shape is `createReflectable<V>()` (`@weasel-js/registry`, re-exported from core): a keyed store a registry embeds and writes through, which hands out a read-only `Reflection` — `get`, `has`, `entries()`, `subscribe`, `getVersion`. `entries()` returns the same frozen array until the next change, so the whole surface drops straight into `useSyncExternalStore`. Each entry carries the live value, the registrant's `source` when it named one (built-ins register as `'kit'`), and `shadowed` — the registrants it displaced, oldest first, which is the conflict report. Each registrant is one frozen object for as long as it is registered, the live one reported as the entry's `live`, so the owner can remove any one of them with `release(key, registrant)`. Two write verbs: `push` stacks and returns a release that uncovers what it displaced (paint kinds, markers), and `set` replaces in place like `Map.set` (fonts, modes) and returns a release that does nothing once a later `set` replaced it. A `push` with a `rank` stays under higher-ranked registrants whenever they arrived, which is how icon overrides stay over tables added after them. `batch(fn)` announces a run of writes as one change, and `createValuesReader(reflection)` reads the live values as one cached array. `stack(key)` reads one key's registrants live last without building the entries, which is how a dep source reads the ones beneath it on every `get`. The actions and dep registries keep one store per scope node, created `layered` (stacking there is how a scope overrides, so it draws no clash warning) and, for actions, `holdPlace`, which keeps an id released and registered again in one tick in its place, as `useAction` does when its action object changes; each hands its node's store out as `registry.reflection`.

**Extension registries.** A registry whose entries change what a document does when it is read back — op factories, which rebuild a restored history's ops, and shader sources — is an `ExtensionRegistry` (`createExtensionRegistry` in `@weasel-js/registry`), and every one follows the same rules (2026-11-14):

| Call | Result |
|---|---|
| The value the id already resolves to | No change. Each call returns its own release, and the id stays until every release has run. |
| A different value | Throws `ExtensionConflictError`, in development and production alike. |
| A different value with `replace: true` | Replaces it; releases of the value it displaced do nothing after. A module re-registering on hot reload passes it. |
| A registry made with a `parent` | Resolves its own ids, then the parent's. Registering over an inherited id is the same conflict, and `replace` shadows it in this registry only. |

Hosts that must not see each other's extensions make one each; hosts that share them hold one registry, or children of one. For op factories that host is a scene or a history: `createScene({ opRegistry })` and core's `createHistory(adapter, { opRegistry })` restore through the registry given, `defaultOpRegistry` otherwise, and `registerOpFactory` writes to the default. Shader sources stay module-wide, and so are paint kinds, each of which keeps the programs it declares to itself. Compiled programs and every other GPU resource stay on each renderer.

Registries that don't embed it, and why:

- **Tools**, **Canvas layers** — a prop read at render; the caller already holds the whole map.
- **Ops**, **Scene function fields** — per-scene options objects with no runtime enumeration need beyond the scene itself.
- **Actions** — a scope tree: one id resolves differently per scope, and `mute` hides an entry without removing it, so "the entries" has no single answer.
- **Shader programs (compiled)** — a per-renderer cache of GL objects, rebuilt from the source registry, which is the one reflected.
- **Easings** — a read-only constant.
- **Canvas fonts** (`listCanvasFonts`) — whether a family is served depends on the fallback policy in force, so the list is computed, not stored.
- **Node shapes**, **content handlers** — priority-ordered predicate lists, not keyed lookups; two painters matching one node is ordering, not a conflict.
- **Quantity display kinds** — kept a static built-in table so `@weasel-js/quantity` stays free of module side effects.
