# 43. Clips, rigs, and skins

Chapter 41's animator moved one value at a time, each animation started from code. This chapter writes motion
down ahead of time: a **timeline** holds keyframes for several values against one playhead, and a **clip** is a
timeline written as JSON, so it can sit in a file, be saved with a document, or come from another tool. Then it
moves a character rather than boxes: a **rig** binds a skeleton of joints to scene nodes, and a **skin** bends a
path by how much each joint pulls on each of its points. The example is a side example: a small walker, a body
and head over two bending legs, playing a walk cycle from a JSON file under the UI kit's timeline panel. Chapter 44
is a side example too; Chapter 46 picks Stoat up again where Chapter 40 left it.

```weasel-embed
chapter: 43
height: 540
```

The walker steps in place, its body bobbing and its shadow narrowing as each leg passes under it. Press Pause and
it stops mid-stride, knees bent. Drag the playhead along the ruler, or focus the ruler and press Page Up,
and the walker takes the pose that moment of the clip gives it. Watch the readout under the panel: Body shown and Leg
shown change as it walks, and Body committed and Leg committed never do. Drag a key's mark along the walker row and
the stride changes where it plays next.

## Timelines

A timeline plays **tracks** against one **playhead**, in ms. A **sampled track** is a list of keyframes, each a time
and a value, with the easing that shapes the approach into it; the value at any time is read from the keys on either
side, so the track is a pure function of the playhead and can be read in any order. A sampled track with a
`target` shows its value on that target (Chapter 41) through a hold, so it adds with everything else moving the
target, as a tween does:

| Playhead against the track's keys | The target |
|---|---|
| Before the first key | Left alone. |
| From the first key to the last | Shows the sampled value in place of its committed one. |
| Past the last key, or the timeline finished or canceled | Commits what it shows, and is free for others to move. |

`animator.timeline(options)` runs one and answers a **timeline handle**: `pause`, `resume`, `seek(t)`, `setLoop`,
`setTimeScale`, `cancel`, and `edit(fn)` for changing its tracks while it plays. A seek shows the values at its time at
once, paused or not. A timeline can also hold an **event track**, callbacks fired as the playhead crosses their
times, and a **timeline track**, another timeline nested at a time in its parent, windowed, sped up, looped, or
remapped. The example uses neither; [Timelines and clips](reference/08-motion/04-timelines-and-clips.md#event-tracks)
covers both, with events booked ahead on another clock for sound.

## Clips

A live track holds things JSON cannot: a target, an easing function, an event's callback. A **clip** holds names in
their place. Its version, its duration, whether it loops, and its tracks, each naming its target, with keys whose
values are plain data and whose easings are named. (This is not Chapter 23's clip, which cuts a container's paint to
a path.) The walk cycle is one file: a rig track keyed every eighth of its 1200 ms, and a shadow track beside it.
Its first two keys:

```json
--8<-- "stoat/src/steps/43-rig/walk-cycle.json:1:27"
```

A **binder** turns the names back into live things, and `bindClip(clip, binder)` answers what `animator.timeline`
takes. `bindClip` checks every field as it binds and throws on a name its binder does not know, so the example takes
the parsed file as a `Clip` unchecked and lets the bind refuse a bad one. `sceneClipTargets(scene, { rigs })` is the
binder's target lookup over a scene: `pose:<id>` names a node's pose target (Chapter 42), `rig:<name>` names a rig
passed under that name, and `data:<id>.<field>` names a field of a node's data through a lens:

```ts
--8<-- "stoat/src/steps/43-rig/useWalkCycle.ts:use-walk-cycle"
```

The effect starts the timeline when the walker's rig is bound and cancels it when the example closes. Canceling
commits what each target shows, and the shadow's document pose is the clip's first and last key, so a walk stopped
at a lap's end has nothing to write. `toClip(timeline)` goes the other way, writing a live timeline back as a clip
by the names `bindClip` left on its tracks, so an editor that changed a bound clip can save it. A clip can also name
**ranges**, stretches of its time such as a jump inside a longer run, and `rangeTimeline` plays one.

## A timeline panel

`AnimatedTimeline` (`@weasel-js/ui/components/Timeline`) is the UI kit's timeline bound to a running handle: a
transport (Play and Pause, Reverse, Loop, and a rate), a ruler whose playhead drags or steps by key, and a row
of key marks for each track, labeled by the track's `label`. It reads the handle on the engine's frame loop, the
`useVisibleRaf` of Chapter 4, and a key dragged, stepped, or inserted in a row is written through `handle.edit`, so
the running walk changes and the file does not. `AnimatedTransport` (`@weasel-js/ui/components/Transport`) is the
transport row alone, for an app with no lanes to show. A timeline is a `group` named by its
`label` or `aria-label`, or Timeline with neither, so only the canvas needs a name from the example, which puts it
in a `section` named Walker:

```tsx
--8<-- "stoat/src/steps/43-rig/Walk.tsx:scene-canvas"
```

## Skeletons

A **skeleton** is a list of **joints**, each with a name, its parent's name (or `null` for a root), and a **bind
transform**: where it rests in its parent's frame, as `x`, `y`, `rotation` in radians, and two scales. A joint comes
after its parent in the list. A **skeleton pose** is a set of changes from the bind, by joint name: `x`, `y`, and
`rotation` add to the bind's, scales multiply, and a joint or field left out stays at rest. The walker has a hip at
its root and four joints down each leg, the thigh turned to point down and the foot turned forward:

```ts
--8<-- "stoat/src/steps/43-rig/walker.ts:joints"
```

Resolving a pose walks the list once, composing each joint's matrix onto its parent's, which is **forward
kinematics**: turn a thigh and the shin and foot below it come along. A pose names only what it moves, so the walk
cycle's keys hold a hip height and a thigh, shin, and foot rotation for each leg, and leave the toes at rest. The foot
is keyed against the shin above it: it stays flat on the ground while its leg carries the body, tips up for the heel
to strike, and rolls onto the toe to push off, so no point of a leg goes below the ground. **Inverse kinematics** goes the other
way: `solveIk(skeleton, pose, options)` turns a chain of joints until its tip reaches a point, for a foot planted on
uneven ground or a hand reaching for a handle, and its pose is held on the rig beside a clip. The example leaves it
out, along with `mirrorPose`, which faces a pose the other way; [Rigs and
skins](reference/08-motion/07-rigs-and-skins.md#inverse-kinematics) covers both.

## Rigs

A **rig** binds a skeleton to scene nodes. `bindRig(options)` binds one, and `useRig(options)` binds one for a
component's life, dropping what it shows when the component unmounts. A **binding** names a joint and the nodes that
ride it whole, each keeping the offset from the joint it has at rest; the walker's body and head ride the hip.
Each goes where its joint carries it on the canvas, whatever container it is in.

The rig's whole pose is one target, `rig.target`, a `Target<SkeletonPose>`. Everything Chapter 41 said of a target
holds for it: a clip's track shows a pose on it, two clips on one rig crossfade by weight, and a tween from one pose
to another adds on top. The clip names it `rig:walker`, and `sceneClipTargets` finds it under `rigs.walker`. A
track over part of a rig names joints as its `axes`, so an arm's clip can play over a walk.

**Nothing a rig shows is written.** Each frame the target moves, the rig resolves the skeleton and sets each bound
node's pose as an override (Chapter 14), and commits the overrides once: no history entry, no document write. The
rig's committed pose is its own, not the document's. Only `rig.bake()` writes the frame shown into the nodes, as one
undo entry. That is why Body committed never moves while Body shown bobs.

A rig can also live in the document: the skeleton in a node's data, a `joint` or `skin` on each node under it, read
and kept bound by `useRigNode`. The example builds its rig in code and leaves that out;
[A rig in the scene](reference/08-motion/07-rigs-and-skins.md#a-rig-in-the-scene) covers it.

## Skins

A leg that bends at the knee cannot ride one joint whole. A **skin** gives each point of a path a **weight** per
joint, how much that joint's motion moves it, and each frame every point goes where its joints carry it, averaged by
weight. A point is a coordinate pair of the path as a polygon, anchors and curve handles alike, so a leg drawn with a
point every few units has points along its length to move. `autoSkin(path, skeleton)` weighs each point by its
distance to each **bone** at rest, where a bone runs from a joint to each of its children and moves with the joint
it starts at:

```ts
--8<-- "stoat/src/steps/43-rig/walker.ts:bindings"
```

Both legs stand in one place at rest, so weighed against the whole skeleton a front leg's point would lie as near
the back leg's bones as its own. Each leg is weighed against its own chain instead, the hip and that leg's joints.
The toe joints exist to end the feet's bones: a joint with no child has no bone, so without them the feet would
weigh nothing, and the sole would bend with the shin.

**The blend runs on the CPU, on the main thread,** each frame the rig's target shows. The renderer has no skinning:
the rig bends each skinned path, linear in its points times the joints that weigh them, and hands the bent path to
the canvas as that node's override, as it hands a bound node its pose. A rig no animation moves costs nothing.

## Rigging tools

`@weasel-js/rig` edits a rig stored in the document on a canvas. The **bone tool** (J) draws joints and drags them
into place in the rig node's `data.skeleton`; the **weight tool** (W) paints how much the active joint weighs each
point under a brush, into each path's `data.skin`. Both are tools in Chapter 16's sense, bindings over actions, and
each finished edit is one undo entry. Removing a joint drops its weights from every skin in the
same entry. The walker's rig is in code, so the example has no tools; [Rigging](reference/06-editing/14-rigging.md)
covers their wiring and options.

## Motion from files

An animated SVG or a Lottie file reads in as nodes and a clip. Its tracks name what they move by node id and
property, such as `wheel.transform.rotate` or `dot.opacity`, and `svgClipBinder` from `@weasel-js/svg` is the
binder that resolves those names over the nodes the import added. Going out, a clip and the nodes it moves are
written as SVG animated by CSS or SMIL, or as Lottie. The example reads no file but its own;
[Motion from files](reference/08-motion/11-motion-from-files.md) covers the readers and writers, and
[Lottie](reference/09-data-in-and-out/07-lottie.md) the subset of Lottie read.

## The example

`Walk` mounts Stoat's theme and glyphs, then binds the rig and starts the clip on one animator. The canvas has no
features: nothing in the example is edited by hand, so it only draws, and its `animator` prop makes it paint again
on the animator's frames. A seam under the canvas resizes it, `walkView` fits the camera to the walker whenever it
or the frame does, and the readout comes last because its figures change on every frame:

```tsx
--8<-- "stoat/src/steps/43-rig/Walk.tsx:walk-app"
```

Underneath, the clip runs in blits as Chapter 41's tweens do. A sampled track's segment search and easing are a
blits key patch and its curves, a loop's laps are counted by blits, and the hold each track keeps on its target
folds with the others through a blits role. Resolving the skeleton and bending the skins are matrix work in
`@weasel-js/geom`, outside blits.

The readout reads `documentPose` and `effectivePose` (Chapter 14) for the body and the front leg. A rig moves only
overrides, which change what is drawn and never the scene's version, so it renders on both:

```tsx
--8<-- "stoat/src/steps/43-rig/PoseReadout.tsx:pose-readout"
```

| File | Holds |
|---|---|
| `Walk.tsx` | The theme and the kit's providers, the scene, the animator, the rig, the canvas and its seam, the panel, and the readout. |
| `walker.ts` | The walker's skeleton, its nodes, the hip's bindings, and the legs' skins. |
| `walk-cycle.json` | The walk cycle, as a clip. |
| `useWalkCycle.ts` | The clip bound to the scene and started. |
| `PoseReadout.tsx` | Committed and shown corners for the body and the front leg. |
| `Walk.css` | The layout, in the theme's tokens. |

From step 40 it imports, unchanged, the glyphs from `icons.ts` and the theme from `theme.ts`. It keeps nothing
between visits. It leaves out event tracks, nested timelines, ranges, `toClip`, inverse kinematics, `mirrorPose`,
`bake`, a rig stored in the scene, the rigging tools, and animated SVG and Lottie, each taught above from the
reference.

## Testing the step

```tsx
--8<-- "stoat/src/steps/43-rig/Walk.browser.test.tsx"
```

The first test lets the walk play until the playhead has wrapped and the front leg has been drawn in several
places, and finds both committed corners where the document put them. The second pauses and finds the leg and the
playhead still a moment later. The third pauses, scrubs to the start, a tenth of the way along, and the end, and
checks the body against the hip height the clip file's own keys and easings give at each time, so no expected
figure is typed in. The fourth mounts the example in a frame 320 pixels wide, sends the seam to its least height,
and finds the head and the ground painted inside the canvas. Beside them, `walker.test.ts` samples the whole cycle
from the file, every 5 ms, bends both legs by their skins, and finds no point below the ground and none outside
`WALK_BOUNDS`. The example takes no clock, so these run in real time
and assert direction and end states, never durations. They run in a real browser because the canvas needs WebGL and
the animator needs real frames.
