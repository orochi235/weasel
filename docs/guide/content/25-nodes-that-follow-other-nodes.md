# 25. Nodes that follow other nodes

Since Chapter 18 a link in Stoat has recorded the two boxes it joins and stayed where it was drawn. This chapter
makes the link compute its line from those boxes, so it follows them through every edit and every drag, and Stoat
stores nothing about where a link is. The same fields draw the kit's boolean groups and path effects, so the
chapter goes through those too, then the copies a container draws, and the two ways code hears what an edit did.

```weasel-embed
chapter: 25
width: 832
height: 630
```

Select Start and drag from the handle beside it onto Work. Now drag either box, and the link follows while the
button is still down. "Move group" and "Turn group", in the "Arrange" menu, move it too. Click the link's line and
press an arrow key, and both boxes move. Select Start and delete it, and the link goes too; Undo brings both back.

## Depending on a node

A **derived node** is a node whose pose, path, or both are computed from other nodes. It declares that with
fields, as a container declares what it does for its children:

| Field | Holds | Answers |
|---|---|---|
| `dependsOn` | The ids of the nodes it reads, in order, or `'children'` | Nothing by itself: it is the list the two functions are handed. |
| `derivePose` | `(node, deps) => pose | null` | The node's pose. `null` falls back to the pose it stores. |
| `derivePath` | `(node, deps) => path | null` | The path the node is painted and picked by. `null` draws nothing. |

Stoat's link names its two boxes and gives both functions:

```ts
--8<-- "stoat/src/steps/25-followers/connect.ts:add-link"
```

`deps` arrives in `dependsOn` order: a `DerivedDep` for each id, holding the dependency's `node` and its `pose`,
or `undefined` for an id the scene does not hold. The `pose` in the spec is a placeholder, which `scene.add`
requires and the node falls back to only while `derivePose` answers `null`.

Nothing in Stoat tells the link to update. The scene keeps each derivation's result with the node, drops it when
an edit touches anything the node depends on, and checks what the function read on every later reading. Moving
Work's group moves Work, so the link's next reading runs the functions again.

**A derivation reads what is shown.** A dependency's `pose` is its override when it has one, else its own derived
pose, else the pose it stores, which is what `effectivePose(scene, node)` answers for any node. Chapter 14's drags
publish each frame as overrides, so a link follows a dragged box before the drag has written anything, and a node
that followed a link would be current in the same reading. `documentPose(scene, node)` answers the same with no
override counted, for code that must not see a drag in flight.

**The functions save as keys.** Chapter 11's rule for a node's functions holds here: each is written to a file as
the key it is registered under, and `derivePath` and `derivePose` each have a table in the scene's registry.

```ts
--8<-- "stoat/src/steps/25-followers/document.ts:create-scene"
```

`scene.add` takes the live function and the scene finds its key by looking the function up, so a link saves as its
`dependsOn`, a `derivePathKey`, and a `derivePoseKey`. Stoat's `file.ts` did not change, because `scene.loadState`
resolves keys against the registry the scene was made with.
[Derived nodes](reference/03-the-scene/07-derived-nodes.md) has the full contract, including when a derivation
reruns and what a cycle answers.

## A connector

The link's two functions are in `link.ts`:

```ts
--8<-- "stoat/src/steps/25-followers/link.ts"
```

Both read the same two dependencies. The path is what the painter draws and what a press picks. The pose is where
the node is for everything else: its bounds, the selection's frame, and snapping all read `effectivePose`.

Chapter 18's link painter is gone. The kit's built-in painter `kit:derived` draws any node that has a `dependsOn`
list and a `derivePath`, in the node's `data.fill` and `data.stroke`, and a press picks such a node only on its
ink, so the link is still picked on its line alone. The stroke's `markerEnd: 'arrow'` is Chapter 4's arrowhead.

**A dependency's pose is in the deriving node's frame.** Work sits inside a group, and the link does not. The
scene hands `linkPath` Work's pose rebased into the frame the link is stored in, turn included, so "Turn group"
arrives as a `rotation` on that pose. A box is drawn through its pose's whole frame, the turn and any skew a resize
left in `transform`, so Chapter 23's `linkEnds`, in `outline.ts`, maps its target back through that frame
(`poseFrameInverseOf`) before it measures, and the crossing out again (`poseFrameOf`). The crossing is taken on the
outline the box painter draws, the corners' straight chords included, so the line meets the box where it is painted.
While the boxes touch or overlap there is no line, and `linkPose` keeps the link at a zero-size pose midway between
them. Chapter 23's connect drag and every later chapter's links end through `linkEnds`.

**A link lives where its boxes are.** A node whose `dependsOn` names at least one id is a **follower**, and in a
paged scene `followerHome(scene, { dependsOn })` answers where it belongs: the page every node it follows is on,
or the page run when they are on two pages or one is on none. `scene.add` does not place a follower, so `addLink`
passes that answer as `parent`. From then on the kit's edits keep it there: a drag that takes a box to another
page moves the box's followers in the same undo entry, frontmost in their new parent. A link therefore cannot
count on painting under the boxes, as Chapter 18's did from index 0, and its line runs between the boxes' edges, as
Chapter 23's does.
[Pages](reference/03-the-scene/10-pages.md#followers-and-the-pasteboard) has the follower rule.

**Deleting an end deletes the link.** A removal takes every node that derives from what it removes, which is
Chapter 22's removal closure: `scene.remove(id)` and the kit's `delete` take the node, its subtree, and each node
naming any of those in `dependsOn`, as one undo step that puts all of them back. A link never outlives a box, so
`linkPath` meets `undefined` only for an id that is not in the scene yet, which `dependsOn` allows. An end moves
to another box with `scene.setDependsOn(id, dependsOn)`, one undo step.

## What a derived node refuses

A derived pose has nowhere to store a write, so the kit's edits send the write to the nodes it derives from.

| Edit | What it does to a node whose pose derives from an id list |
|---|---|
| `scene.setPose` | Writes the stored pose, which nothing reads while `derivePose` answers. |
| Move, nudge, and align | Move the nodes it names in its place, through as many derived nodes as that takes (`moveSources`). |
| Resize, rotate, and flip | Write those nodes too (`shapeSources`), measured on the derived node's own box when it is selected alone. |
| Path edit and the pathfinder | Leave it out: there is no stored path to edit. |
| Duplicate and paste | The copy follows the copy of each source copied with it. A duplicate follows the original of each that was not; a paste leaves the node out, with the reason `'dependency-not-copied'`. |
| Delete | Removes the derived node. Its sources stay, apart from any a path effect had hidden. |

The handles need no rule of their own. Selection chrome is drawn at `effectivePose`, so a selected link's frame
sits on its derived box, and a drag there runs the same action as on any node. The action reads the node's
fields: a `derivePose` beside an id list is the whole signal. A node that derives only its path keeps the pose it
stores, and a move writes that pose to no visible effect, which is why Stoat's link derives both.
[Transforming](reference/06-editing/02-transforming.md) says what each action writes.

## Nodes drawn through their children

`dependsOn: 'children'` derives a container from its own children, in child order. A container that derives its
pose that way is an **envelope**: it sizes itself to what it holds, and is not a frame for it. The kit's function
for one is `unionOfChildren`, in every scene's registry under the key Chapter 11 named, `kit:unionOfChildren`.
`'children'` is the one dependency a removal does not follow, since a container outlives what is in it.

`consumesChildren: true` goes a step further: the children are sources, and the parent alone is drawn. The render
walk skips them, and a press, a region select, or select-all reaches one only after the node is entered, as
Chapter 22 entered a group. A **boolean group** is the kit's node of that kind: a mark whose path is a boolean of
its children's outlines, recomputed when a child changes. `booleanGroupFields()` answers its fields for
`scene.add`: `consumesChildren`, `dependsOn: 'children'`, `derivePath: booleanOfChildren`, and
`derivePose: unionOfChildren`, two functions every scene's registry holds.

| Step | How | What happens |
|---|---|---|
| Make | The action `pathfinder.booleanGroup`, in `presets.pathfinder`, or `makeBooleanGroup(scene, ids, op)` | The selection goes under a new group set to union, in the frontmost operand's place and paint. Nothing moves on screen. |
| Edit | Write `data.boolean`: `'union'`, `'intersect'`, `'subtract'`, or `'exclude'`. Enter the group to edit an operand. | The path follows. Operands run back to front, so subtract takes everything in front from the backmost child. |
| Release | `ungroup` | The operands return to the group's parent, in place, and the group is removed. |

[Booleans](reference/06-editing/07-booleans.md#live-boolean-groups) covers each step.

## Path effects

A **path effect** is a leaf mark that derives its path and its pose from other nodes, its **sources**, and holds
what to make of them in `data.pathEffect`. It is the same shape as Stoat's link, with the kit's functions.

| Effect | Sources | Paints | Hides its sources |
|---|---|---|---|
| `tween` | Two shapes, and a spine if a third is selected | Steps from one shape to the other, along the spine when there is one | No |
| `bendAlong` | A shape and a spine | The shape bent along the spine | No |
| `repeatAlong` | A shape and a path | Copies of the shape along the path | No |
| `textAlong` | A text and a path | The text's first line along the path | Yes |
| `roughen`, `zigzag`, `puckerBloat` | One shape each | The shape's outline, displaced | Yes |

Each is an action of that name in the `pathEffects` preset from `@weasel-js/path-tools/presets`, and reads its
sources from the selection. An effect that hides its sources sets their `hidden` flag in the batch that makes it,
and is then the way to reach them: entering path edit on a text along a path opens the hidden path.
`editPathEffect` changes an effect's settings, and `setEffectPath` and `setTweenSpine` point it at another path
with `setDependsOn`. `releasePathEffect` deletes the effect and selects its sources, shown again, and
`expandPathEffect` replaces it with plain paths of what it shows, which follow nothing.

The effects' derivations are not in every scene's registry. A scene that holds effects is made with
`createScene({ registry: withPathEffectsRegistry() })`; without it the make actions are disabled and a saved
effect does not load. [Path effects and warps](reference/06-editing/09-path-effects-and-warps.md) has every
setting.

## Warps

A warp is not a derived node, and it sits here for the contrast. The warp tools (`plane`, `cloth`, and `pin`, in
`WARP_TOOLS`) bend a path with a few controls, and write the bent geometry into the node as any path edit would.
Beside it they store `data.warp`: the path before warping, and the warp that was applied. Every reader uses the
geometry, and the held warp only lets the tool show its controls again and remake the result. It can go stale
where a derivation cannot: an edit that changes the path some other way leaves a warp that no longer makes it,
and the tool ignores a warp like that. `expandWarp` drops `data.warp` and keeps the geometry.

## Copies

A container's `copiesFromPose`, from Chapter 23's table, draws its children again under each affine the function
returns. The copies are paint, not nodes: nothing stores them, so they follow every edit to the children with no
derivation at all. `@weasel-js/symmetry` builds on it. A **symmetry group** is a group whose `copiesFromPose` is
`symmetryCopies` and whose `data.symmetry` names a kind: `mirror`, `both`, `point`, `radial`, `kaleidoscope`,
`repeat`, or `wallpaper`. Its children are ordinary nodes, drawn once as authored and once more for each copy.

- **A click on a copy picks the child it copies.** The pick carries the press back into the child's own place, so
  selecting, moving, and styling act on the one real node, and every copy follows.
- **`createSymmetry(scene)`** answers a controller that makes groups and edits their settings. Its `contribution`
  goes in `<SceneCanvas ambient>`, and `symmetryRegistry` holds the key a group saves under.
- **`bakeSymmetry(scene, id)`** replaces the group with a plain group holding a real node for every copy.

[Symmetry](reference/06-editing/13-symmetry.md) has the kinds and the controller, and
[Copies](reference/03-the-scene/08-what-a-container-does-for-its-children.md#copies) the field.

## Edit passes

A derivation computes on reading and writes nothing, which suits anything that can be worked out from what the
document holds. A relation whose result must be stored, such as a count kept in a document value, needs a write
that lands with the edit that broke it. Chapter 6's **edit pass** is that write.

`scene.addEditPass(pass, { order })` adds one and returns its remover. The scene calls `pass(summary)` after an
edit's own writes have landed, and the ops it answers join the same undo entry. The summary names what the edit
did, by id:

| `SceneEditSummary` | Holds |
|---|---|
| `added`, `removed`, `posed`, `dataChanged` | Nodes added, removed, and written to, by pose or by data. |
| `reparented`, `reordered` | Nodes that changed parent, or place among their siblings. |
| `fieldsChanged` | Nodes whose layer, `dependsOn`, layout, or another declared field changed. |
| `docChanged` | The document values set. |

Each pass runs once per edit, in `order`, and sees what earlier passes wrote but never its own ops, so a pass
cannot trigger itself. Undo, redo, and a history replay run no passes, since they restore an edit whose passes
already ran. An untracked write is not summarized, and a pass that throws reverts the whole edit. Stoat adds none:
everything about a link is computed. Chapter 47's diagram package uses passes to keep a routed edge clear of nodes.
[Changing a scene](reference/03-the-scene/12-changing-a-scene.md#edit-passes) has the rules.

## The change feed

`scene.subscribe` says that the scene changed. Code that keeps something of its own built from the scene, such as
an index or a copy in another renderer, needs to know what changed, and derived nodes are why it cannot read
that off the edit: moving Start changes the link, which the edit never named. `scene.changesSince(token)` answers
it. A reader keeps the `token` from its last call and passes it to the next:

| `SceneTouches` | Meaning |
|---|---|
| `token` | What to pass next time. |
| `ids` | Every node whose paint, pose, or box can have changed, or `'unknown'`. |
| `parents` | The containers whose child list changed, with `null` for the top of the tree. |
| `structural` | Whether paint order can have moved. |

`ids` is widened when it is read: to each node an edit named it adds every node that derives from one, every
descendant, and each envelope above one. It includes nodes whose override changed, so a reader follows a drag as
the link does. A removed node is reported by its id. `'unknown'` means "rebuild from the whole scene", and is the
answer to a call with no token, after `loadState`, after a layer change, and after an op an app registered itself.
The canvas's own pick index and layer caches read this feed, and Chapter 36 builds on it.
[The change feed](reference/03-the-scene/14-the-change-feed.md) also covers `onPoseWrite` and `createPoseFeed`.

## The example

`link.ts` is new and holds the link's key, its stroke, and its two functions. `addLink` in `connect.ts` adds a
derived node under `followerHome` in place of a line with a stored pose, and the connect drag's drop picks through
anything over a box, since a link can now cross one. `drawBox.ts` loses the link painter, and `model.ts`'s `LinkData`
shrinks to a role and a stroke, since `dependsOn` holds the ends. `document.ts` registers the functions. The
handle and the bindings are Chapter 18's, unchanged, and so is `Stoat.tsx`. Chapter 47 replaces this connector
with the diagram package's, which routes around boxes and carries labels.

## Testing the step

```tsx
--8<-- "stoat/src/steps/25-followers/Stoat.browser.test.tsx"
```

Every test starts from a link made by dragging Start's handle onto Work. The first moves Work's group with one
`setPose` and finds the link slanted toward Work's new place, then level again after an undo. The second holds a
drag of Start: the link has moved and the history has not, and the release adds one entry. The third selects the
link and nudges it, and both boxes move 10 to the right in one "Nudge" entry. The fourth deletes Start, which
takes the link in the same entry, and one undo restores both. The last saves, undoes, and reopens, then moves the
group to show the reopened link still derives. They run in a real browser because the canvas needs WebGL.
