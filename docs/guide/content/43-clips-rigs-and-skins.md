# 43. Clips, rigs, and skins

Each animation so far has moved one thing, started from code, to a place worked out at the moment. This chapter writes
motion down ahead of time. A **timeline** holds keyframes for several values against one playhead, and a **clip** is a
timeline written as JSON, so it can sit in a file, be saved with a document, or come from another tool. Then the
chapter moves a character rather than boxes: a **rig** binds a skeleton of joints to scene nodes, and a **skin** bends a
path by how much each joint pulls on each of its points.

The example is a side example: a small walker, a body and head over two bending legs, playing a walk cycle from a JSON
file above the UI kit's timeline panel. Chapter 46 picks Stoat up again where Chapter 40 left it.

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
and a value, with the easing that shapes the approach into it. The value at any time is read from the keys on either
side, so the playhead can jump anywhere and the track still has an answer. A sampled track with a `target` shows its
value on that target through a hold (Chapter 41), so other holds mix with it and other animations add on top:

| Playhead against the track's keys | The target |
|---|---|
| Before the first key | Left alone. |
| From the first key to the last | Shows the sampled value in place of its committed one. |
| Past the last key, or the timeline finished or canceled | Commits what it shows, and is free for others to move. |

`animator.timeline(options)` runs one and answers a **timeline handle**: `pause`, `resume`, `seek(t)`, `setLoop`,
`setTimeScale`, `cancel`, and `edit(fn)` for changing its tracks while it plays. A seek shows the values at its
time at once, paused or not. Finding the keys around the playhead, easing between them, and counting laps are
blits' work, as Chapter 41's tweens are. A timeline can also hold two other kinds of track. An **event track** is
callbacks fired as the playhead crosses their times, and a **timeline track** nests another timeline, which may be
sped up, looped, or cut to a window. The example uses neither; [Timelines and
clips](reference/08-motion/04-timelines-and-clips.md#event-tracks) covers both.

## Clips

A live track holds things JSON cannot: a target, an easing function, an event's callback. A **clip** holds names in
their place, and the rest of a timeline as plain data: its duration, whether it loops, and its tracks and their keys.
(This is not Chapter 23's clip, which cuts a container's paint to a path.) The walk cycle is one file: a track for the
walker's rig, keyed every eighth of its 1200 ms, and a track for its shadow. The rig track's first two keys:

```json
--8<-- "stoat/src/steps/43-rig/walk-cycle.json:1:27"
```

A **binder** turns the names back into live things, and `bindClip(clip, binder)` answers what `animator.timeline`
takes. It checks every field as it binds and throws on a name its binder does not know, so a bad file is refused there
and needs no check of its own. `sceneClipTargets(scene, { rigs })` is the binder's target lookup over a scene:
`pose:<id>` names a node's pose target (Chapter 42), `rig:<name>` names a rig passed under that name, and
`data:<id>.<field>` names a field of a node's data:

```ts
--8<-- "stoat/src/steps/43-rig/useWalkCycle.ts:use-walk-cycle"
```

The effect starts the timeline when the walker's rig is bound and cancels it when the example closes. `toClip(timeline)`
goes the other way, writing a live timeline back as a clip by the names `bindClip` left on its tracks, so an editor that
changed a bound clip can save it. A clip can also name **ranges**, stretches of its time such as a jump inside a longer
run, and `rangeTimeline` plays one.

## A timeline panel

`AnimatedTimeline` (`@weasel-js/ui/components/Timeline`) is the UI kit's timeline bound to a running handle: a
transport (Play and Pause, Reverse, Loop, and a rate), a ruler whose playhead drags or steps by key, and a row
of key marks for each track, labeled by the track's `label`. A key dragged, stepped, or inserted in a row is written
through `handle.edit`, so the running walk changes and the file does not. `AnimatedTransport`
(`@weasel-js/ui/components/Transport`) is the transport row alone, for an app with no tracks to show. The example hands
the panel the handle and nothing more. The canvas above it has no features, since nothing here is edited by hand, and
its `animator` prop has it paint on the animator's frames:

```tsx
--8<-- "stoat/src/steps/43-rig/Walk.tsx:scene-canvas"
```

## Skeletons

The walk cycle's larger track moves a rig, which starts from a skeleton. A **skeleton** is a list of **joints**, each
with a name, its parent's name (or `null` for a root), and a **bind transform**: where it rests in its parent's frame,
as `x`, `y`, `rotation` in radians, and two scales. A joint comes after its parent in the list. The walker has a hip at
its root and four joints down each leg, the thigh turned to point down and the foot turned forward:

```ts
--8<-- "stoat/src/steps/43-rig/walker.ts:joints"
```

A **skeleton pose** is a set of changes from the bind, by joint name: `x`, `y`, and `rotation` add to the bind's, scales
multiply, and a joint or field left out stays at rest. So the walk cycle's keys hold only a hip height and a thigh,
shin, and foot rotation for each leg. Resolving a pose walks the list once, composing each joint's matrix onto its
parent's. That is **forward kinematics**: turn a thigh, and the shin and foot below it come along.

**Inverse kinematics** goes the other way. `solveIk(skeleton, pose, options)` turns a chain of joints until its tip
reaches a point, for a foot planted on uneven ground or a hand reaching for a handle, and answers a pose you can
hold on the rig beside a clip. The example leaves it out, along with `mirrorPose`, which faces a pose the other
way; [Rigs and skins](reference/08-motion/07-rigs-and-skins.md#inverse-kinematics) covers both.

## Rigs

A **rig** binds a skeleton to scene nodes. `bindRig(options)` binds one, and `useRig(options)` binds one for a
component's life, dropping what it shows when the component unmounts. A **binding** names a joint and the nodes
that ride it whole, each keeping the offset from the joint it has at rest; the walker's body and head ride the hip.
Each goes where its joint carries it on the canvas, whatever container it is in. The example binds its rig and
starts the clip on one animator:

```tsx
--8<-- "stoat/src/steps/43-rig/Walk.tsx:walk-app"
```

The rig's whole pose is one target, `rig.target`, a `Target<SkeletonPose>`. Everything Chapter 41 said of a target
holds for it: a clip's track shows a pose on it, two clips on one rig crossfade by weight, and a tween from one pose
to another adds on top. A track over part of a rig names joints as its `axes`, so an arm's clip can play over a walk.

**Nothing a rig shows is written.** Each frame the target moves, the rig resolves the skeleton and sets each bound
node's pose as an override (Chapter 14), with no history entry and no document write. The rig's committed pose is
its own, not the document's. So Body committed never moves while Body shown bobs. Only `rig.bake()` writes the
frame shown into the nodes, as one undo entry.

A rig can also live in the document: the skeleton in a node's data, a `joint` or `skin` on each node under it, read
and kept bound by `useRigNode`. The example builds its rig in code and leaves that out;
[A rig in the scene](reference/08-motion/07-rigs-and-skins.md#a-rig-in-the-scene) covers it.

## Skins

A leg that bends at the knee cannot ride one joint whole. A **skin** gives each point of a path a **weight** per
joint, how much that joint's motion moves it, and each frame every point goes where its joints carry it, averaged by
weight. The points are the path's own, anchors and curve handles alike, so the walker's legs are drawn with one every
few units: a leg with points only at its corners would have none at the knee to bend.

`autoSkin(path, skeleton)` weighs each point by its distance to each **bone** at rest, where a bone runs from a joint to
each of its children and moves with the joint it starts at:

```ts
--8<-- "stoat/src/steps/43-rig/walker.ts:bindings"
```

Each leg is weighed against its own chain, the hip and that leg's joints. Both legs stand in one place at rest, so
weighed against the whole skeleton a front leg's point would lie as near the back leg's bones as its own.

A joint with no child has no bone. The toe joints exist to end the feet's bones: without them the foot joints would pull
on no point, and the sole would bend with the shin.

**The blend runs on the CPU, on the main thread,** each frame the rig's target shows. The renderer has no skinning: the
rig bends each skinned path and hands the result to the canvas as that node's override. The cost grows with a path's
points times the joints that weigh them. A rig no animation moves costs nothing.

## Rigging tools

A rig stored in the document can be edited on a canvas, with the tools in `@weasel-js/rig`. The **bone tool** (J) draws
joints and drags them into place in the rig node's `data.skeleton`. The **weight tool** (W) paints how much the active
joint weighs each point under a brush, into each path's `data.skin`. Each finished edit is one undo entry, and removing
a joint drops its weights from every skin in the same entry. The walker's rig is in code, so the example has no tools;
[Rigging](reference/06-editing/14-rigging.md) covers their wiring and options.

## Motion from files

Not every clip is written by hand. An animated SVG or a Lottie file reads in as nodes and a clip. The clip's tracks name
what they move by node id and property, such as `wheel.transform.rotate` or `dot.opacity`, and `svgClipBinder` from
`@weasel-js/svg` is the binder that resolves those names over the nodes the import added. Going out, a clip and the
nodes it moves are written as SVG animated by CSS or SMIL, or as Lottie. The example reads no file but its own;
[Motion from files](reference/08-motion/11-motion-from-files.md) covers the readers and writers, and
[Lottie](reference/09-data-in-and-out/07-lottie.md) the subset of Lottie read.

## Testing the step

```tsx
--8<-- "stoat/src/steps/43-rig/Walk.browser.test.tsx"
```

Playing, the clip wraps round and draws the front leg in several places, while both committed corners stay where the
document put them. Paused, it holds still. Scrubbed, the body stands where the clip file's own keys and easings put the
hip at that time, so no expected figure is typed in. `walker.test.ts`, beside these, bends both legs through the whole
cycle and finds no point below the ground.
