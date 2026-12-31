# 42. Animating a scene

Chapter 41's animator moved values an app owned. This chapter hands it the nodes of a scene, and the camera. A
document is saved, undone, and read by everything derived from it, so what should it hold while a box is halfway
somewhere? The document holds where the node is going from the moment the move starts, and the travel is shown through
the scene's overrides, as a drag's was in Chapter 14. So a save or an undo is right on every frame, and a link drawn to
the box follows it.

The example is a side example: Stoat's first document on one editable canvas, whose content eases in as it opens, whose
lane's boxes glide aside as another is added, and whose camera glides to a box picked from a list. Chapter 46 picks
Stoat up again where Chapter 40 left it.

```weasel-embed
chapter: 42
width: 832
height: 470
```

The page's content rises into place as the example opens. Press Add box (or B) three times: each new box slides in
from past the lane's right edge, and the boxes already there glide aside to make room. Pick Box 1 in the list, press
Add box again, and watch the readout under the canvas: Committed jumps to Box 1's new place at once, and Shown
travels there. Press Undo, and Committed jumps back while Box 1 glides home and the newest box leaves to the right,
fading.

Pick Later, on the second page, and the camera glides to it. Reload and drag a box while it is still rising: the drag
takes it, and it lands where you drop it.

## Pose targets

A **pose target** is a target (Chapter 41) over one node's pose. Its committed value is the node's document pose,
written inside `scene.untracked`, so it reaches the document without entering history. Its shown value is published
to `scene.overrides` (Chapter 14) as a ply of its own, which painting, picking, and every derived node read, and
which is cleared once the node comes to rest.

`scenePoseTarget(scene, id)` answers it, and answers the same target on every call for one node, so everything
animating a node adds, as Chapter 41's offsets did. The adapter that `useSceneAdapter(scene)` builds hands out the same
targets, through `poseTarget(id)`, and the helpers below find them there.

Three rules follow from where the two values live:

| Rule | So |
|---|---|
| A commit equal to the stored pose writes nothing. | Animating a node to where it already is leaves the document alone. |
| The writer wins. | When something else writes the pose mid-flight, such as a drag's commit or an undo, the move stops without committing, and the node shows the new pose. |
| One commit a frame. | Every pose target publishing into a table shares one `overrides.commit()` per frame. |

Nodes kept outside a scene can have pose targets too. `createPoseTarget` builds one over any `get`, `set`, and
overrides table. `createWrittenPoseTarget` serves a store with no overrides at all, such as React state: it writes
the pose on screen to the store every frame, and the committed pose once the node rests.
[Pose targets](reference/08-motion/05-animating-a-scene.md#pose-targets) has every option.

## Moving a node

`tweenPose(animator, adapter, opts)` moves node `id` to `to` over `ms`, and `springPose` does it on a spring. By
default each records one set-pose op from the committed pose to `to` before it starts, so the document holds the
destination throughout and one undo returns the node to where it began. Undone mid-flight, the node comes to rest on
the undone pose at once; with `rewind: true` it travels back along the way it came, and turns forward again if the undo
is redone. `from` is where the move appears to start, and nothing is written there.

Every move of a node shares the cancel key `pose:<id>`. A second tween adds to the first and bends it toward its own
destination; a spring interrupts every move under the key and starts at their velocity. `staggerSpringPose` springs a
list of nodes a delay apart, each shown at its `from`, where it names one, until its turn comes.

The example's entrance is a tween per node of each page's content:

```ts
--8<-- "stoat/src/steps/42-scene-motion/entrance.ts:use-entrance"
```

`to` is the pose the document already holds, so the commit writes nothing, and `recordOp: false` records nothing,
since nothing changed. Only `from`, 60 units below, is shown, and the tween carries what is drawn up into place.
Each node takes 150 ms longer than the one before, so they land in turn. Delaying each tween would do that too, but a
node waiting its turn would be drawn at its place until its tween began and then drop below it.

Each tween names a place, not a distance. In development, React's Strict Mode runs the effect twice and cancels the
first run, and every node still lands at home.

## Animating writes

The other way to animate a node is to leave the code that moves it alone and make the write itself glide.

| Wrapper | Replaces | Does |
|---|---|---|
| `animateOnSetPose(adapter, animator, opts?)` | `setPose` | Every write glides: the document takes the pose at once, and only what is shown travels. Writing again mid-glide bends it toward the new pose. |
| `animateLifecycle(adapter, animator, opts)` | `insertNode`, `removeNode` | A node arrives from `enterFrom(final)`, and a removed one travels to `exitTo(current)` before it goes. |

Both answer the adapter they were given with those members replaced, so they reach only code that writes through that
adapter. To glide what the scene itself is told, a canvas takes a **seat** as its `poseTransition` prop. A seat names
the transition that shows each glide, which the next section builds, and says which of the scene's writes glide and how
nodes arrive and leave. It writes nothing. It decides by each write's **origin**:

| Origin | Written by | Glides by default |
|---|---|---|
| `'call'` | A direct scene call, `scene.setPose` or a batch | Yes |
| `'undo'`, `'redo'` | A history step | Yes |
| `'ops'` | An action's commit: a drag's release, a nudge | No: the action showed its own result |
| `'layout'` | A layout pass | No: that is `reflowTransition`'s |
| `'untracked'` | Inside `scene.untracked`, such as a pose target's commit | No |

Four functions on the seat change what it does, each optional:

| Function | Says |
|---|---|
| `glides(write)` | Whether an existing node's write glides, in place of the rule above. |
| `enter(pose)` | Where an added node is first shown. Without it, added nodes appear in place. |
| `enters(write)` | Which additions enter that way. By default every one that is not untracked does, so return `false` for a box the user has drawn by dragging, which is already where it belongs. |
| `exit(pose)` | Where a removed node's **ghost** goes: a copy drawn fading on a layer of its own, which picking, selection, and history never see. Without it, removed nodes vanish. |

The example's seat leaves the rule alone, so undos and redos glide, and sees a removed box off to the right, the way an
added one arrives:

```tsx
--8<-- "stoat/src/steps/42-scene-motion/SceneMotion.tsx:animator"
```

```tsx
--8<-- "stoat/src/steps/42-scene-motion/SceneMotion.tsx:leave-right"
```

## Reflow

The writes a seat leaves alone include a layout's. Chapter 23's lane places its children in slots, and a layout pass
moves them inside the edit that changed the lane. `useAnimatedReflow(scene, animator, opts)` builds a
`ReflowTransition` that carries each displaced sibling to its new place over time, and `<SceneCanvas reflowTransition>`
takes it. It covers a drag's reflow and every reflow a live edit causes. An undo or a redo restores poses rather than
arranging them, so the example hands the same transition to the seat above, which glides those.

"Add box" is Chapter 23's edit, unchanged. It adds a box past the lane's right edge, the pass puts it in the last
slot and moves the others over, and the edit lands as one undo entry. The transition then starts a glide for each
node the pass moved, from where it was shown: the siblings from their old slots, and the new box from where it was
added. Each glided node has a target whose committed value is its slot, so a box already gliding when the next one
arrives turns toward its newer slot from where it stands. On Undo, the history puts every slot back in the document in
one step, the seat glides each sibling home, and the removed box leaves as a ghost.
[Layout](reference/03-the-scene/09-layout.md#animating-the-reflow) lists the transition's members.

## Several writers on one node

Once nodes move by themselves, two writers can want one node at once. Chapter 14 said each writer's entry in the
overrides is a ply, and here is where that matters. Drag a box while it is still rising: the entrance's tween publishes
one ply, and the drag's preview lies over it. The topmost pose wins, so the box follows the pointer, and the tween
keeps running underneath. The release commits one "Move" op, a write from outside the tween, so the writer wins: the
tween stops without committing, and the box stays where it was dropped.

A **pose run** is another kind of writer, for a producer that computes positions frame by frame, such as a force
layout, rather than moving toward a known destination. `usePoseRun({ scene, step, label })` calls `step` once a
frame for every pose it moves and publishes them, then commits once, as one undo entry named `label`, when `step`
reports done or `stop()` is called. A node something else overrides, such as one being dragged, is **pinned**:
never written or committed, and handed to `step` so its neighbors can hold against it. A pose run has its own frame
loop and uses no animator. The example has none. [Pose runs](reference/08-motion/05-animating-a-scene.md#pose-runs)
has its options.

## Momentum

A drag can also hand its node to the animator as it ends. `momentum({ animator, friction, bounds })` is a move
behavior (Chapter 14), given in `selectTool`'s move behaviors: a node released faster than its threshold coasts on,
slowing by `friction`, until it stops or meets an edge of `bounds`. The coast is a decay on each dragged node's
pose target. It has no destination to commit, so here the document keeps the old pose while the node travels. The
flick is recorded as one transform, labeled `'flick'`, once every node has stopped. Dragging a coasting node again
stops its coast where it stands. The example leaves momentum out;
[Momentum and coasts](reference/08-motion/05-animating-a-scene.md#momentum-and-coasts) has the rest.

## The camera

The view moves the same way. A canvas's camera runs on an animator of its own, so an app's `cancelAll()` or `pause()`
leaves it alone. The canvas's handle carries it:

| `SceneCanvasApi` member | Does |
|---|---|
| `animateView(to, opts?)` | Glides to a `View`, or to a function of where a glide in flight is heading, so steps compound. Any other view write cancels it. |
| `animateViewToBounds(bounds, opts?)` | Glides to fit world `bounds` into the canvas, as `fitViewToBounds` fits them, from where a glide in flight is heading. |
| `stopViewAnimation()` | Cancels, and the view stays where it is. |
| `isViewAnimating()`, `viewAnimationTarget()` | Whether a glide is in flight, and where it is heading. |
| `camera` | The view as a target, and the animator that moves it. |

A glide takes the kit's `view.animationMs` setting or 250 ms, eases out, and zooms at an even rate about a fixed point;
under `prefers-reduced-motion` it lands at once. `animateViewToBounds` takes `fitViewToBounds`'s options, `zoom` among
them: `'fit'` (the default) fills the canvas with the bounds, `'keep'` only centers them, and `'out'` keeps the zoom
unless the bounds need less. The example glides to a picked box with `'out'`, so it centers the box without zooming in:

```ts
--8<-- "stoat/src/steps/42-scene-motion/camera.ts:ease-camera-to"
```

It aims at the box's document pose, which is where a box still rising will land. Only the list moves the camera. A
click on the canvas selects and leaves it still: what you click is already in view, and a camera moving under a press
would carry a drag starting from it.

`useViewAnimation(view, animator?)` builds the same surface for any view channel with `get` and `set`, such as a view
an app holds in React state, with `animateToBounds(bounds, dims, opts?)` taking the viewport's size.

Since the camera is a target, motions add on it too. To shake it, start an animation on `camera.animator` with
`camera.target` and no `cancelKey`, such as a spring from a velocity back to where the view stands. It adds to a glide
in flight, and neither `animateView` nor an outside write ends it.

## Other targets

Poses and the view are not all a scene can move. None of these appear in the example:

| Moves | With | Shown through |
|---|---|---|
| One field of a node's data | `sceneDataTarget(scene, id, lens)`, where a `DataLens` reads and replaces the field | An override's `data` function; the committed value is written with `scene.update`, untracked |
| A path node's per-anchor colors | `tweenVertexColors`, `springVertexColors`, and `staggerVertexColors`, from `@weasel-js/animator` | `animator.colorOverrides`, which `<SceneCanvas animator>` paints; nothing is recorded and the data is untouched |
| A node along a path | `pathMotion(path, opts)`, a pose descriptor passed as `tweenPose`'s `geometry` | The pose target, as any tween; `orient` turns the node to the tangent |

[Data targets](reference/08-motion/05-animating-a-scene.md#data-targets) and the sections after it have the rest.

## Presentation

A **presentation** steps a canvas's view through the document's pages as slides, fitting each one whole and gliding
there with the camera's glide. `createPresentationContribution(opts)` is a contribution (Chapter 17), passed in a
canvas's `ambient` list. It registers `present.step`, which moves by a count or to the first or last page, and
`present.go`, which goes to a page by id or index, and binds the arrow keys, Page Up and Page Down, Home, and End
to stepping. The arrow keys are also `nudge`'s, so a canvas that presents leaves the `nudge` preset off, or passes
`keys: false` and steps with `stepPresentation(createCanvasCamera(canvas), pages, request)`. The example does not
present. [Presentation](reference/08-motion/06-presentation.md) has the requests and the fitting options.

## What cannot go to the compositor, and why

Chapter 41's `compositor: 'auto'` handed an element target's run to `Element.animate`, off the main thread. Nothing
in this chapter can go there. The browser's compositor moves an element's transform and opacity, and a node is not
an element but pixels the canvas paints each frame. On a pose target, a data target, or the camera's, `compositor:
'require'` throws, and `'auto'` runs on the main thread. `tweenPose`, `springPose`, and the wrappers take no
`compositor` option at all.

## The example

The canvas takes the reflow transition and the seat, and a pick in the list selects a box and glides the camera to it:

```tsx
--8<-- "stoat/src/steps/42-scene-motion/SceneMotion.tsx:pick"
```

The view opens on the first page whole. `useOpeningView`, in `opening.ts`, fits the page to the size the canvas
reports through `onResize`, and fits it again on each resize until the reader moves the camera.

The readout under the canvas shows the picked node's corner as the document holds it and as it is drawn, both in the
frame its pose is stored in. It reads `documentPose` and `effectivePose` (Chapter 14). What an override shows never
changes the scene's version, so the readout subscribes to both the scene and its overrides:

```tsx
--8<-- "stoat/src/steps/42-scene-motion/PoseReadout.tsx:pose-readout"
```

## Testing the step

```tsx
--8<-- "stoat/src/steps/42-scene-motion/SceneMotion.browser.test.tsx"
```

The tests read the readout. While Later rises, Committed is its home from the start and Shown reaches it only at the
end. When a third box joins the lane, Committed holds Box 1's new slot at once and Shown glides there, and one Undo
puts the old slot back and glides Box 1 home. A pick of Later ends with the canvas's middle painted in Later's fill.
The rest pin the list's selection, the opening view, and the layout in a narrow frame.
