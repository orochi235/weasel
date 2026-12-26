# 5. The scene tree

So far every node in Stoat has stood alone: three boxes, each a root, each drawing its own label. A scene is
a **tree**, though. A node can have a parent and children, the children's poses are measured from the parent,
and the whole tree is cut into **layers** that set what paints over what. This chapter gives Stoat a tree.
Each box's label becomes a child of its box, a locked backdrop sits on a layer of its own beneath the boxes,
and two of the boxes go into a group that moves and turns as one. A panel beside the canvas lists the tree in
the order it paints:

```weasel-embed
chapter: 5
width: 832
height: 384
```

```tsx
--8<-- "stoat/src/steps/05-tree/Stoat.tsx"
```

## Marks and groups

Chapter 2 named the two values of a node's `kind`. They differ in how a node is drawn and how it is hit:

| | `'mark'` | `'group'` |
|---|---|---|
| What it is | One thing drawn and picked as a unit: a shape, a label, an image. | A node the user gathers other nodes into. |
| How it is drawn | By the first painter that claims it. | No painter claims a group. It draws a box under its children only when its `data` holds a `background` or a `border`. |
| Where it is hit | Where its painter's ink covers the point. | Anywhere in its box. |
| `data.fill` and `data.stroke` | Its own paint. | The paint a child's `'inherit'` takes (Chapter 4). |

Stoat's group sets a dashed `border`, so you can see the box it is hit in. The group has no painter, so
`BOX_PAINTER` never sees it.

Having children is not a kind. A mark can have children, and they are the parts it is made of: the label
inside a box is a child of a mark. An emptied group is still a group. "Leaf" means only that a node has no
children at the moment, and `isLeaf(node)` and `hasChildren(node)` are the reads for it.

[Nodes](reference/03-the-scene/02-nodes.md) has both kinds in full, and every field a node carries.

## Parents and children

A node's `parent` is its parent's id, or `null` for a **root**. A parent lists its children's ids in **child
order**, and `scene.roots` is the same list for the nodes with no parent. The first entry of either list paints
first, at the back.

To make a child, give the spec a `parent`. Stoat does it in `initial`, which adds its specs in the order it lists
them, so each parent comes before its children. That needs ids the specs can refer to, so this step names every
node instead of letting the scene make ids. A `NodeId` is a branded string, so a name the app chooses
becomes one through `asNodeId`; Stoat keeps its names in one `ID` table. Each label comes from one small helper:

```tsx
--8<-- "stoat/src/steps/05-tree/Stoat.tsx:label"
```

The label is a mark with `pickable: false`. A click on it lands on whatever is behind it, normally its own box,
so the box and its label act as one thing under the pointer. It still paints, and code can still select it by
id. Picking waits for Chapter 18.

A label is now a node of its own, so it needs a painter of its own. `BOX_PAINTER` stops drawing labels, and
`LABEL_PAINTER` draws the label's text centered in the label's pose. The data type grows a `role` field so each
painter can claim its own nodes. It moves to a file of its own, `model.ts`, with the layer names: every other
file reads Stoat's types from there.

```ts
--8<-- "stoat/src/steps/05-tree/model.ts"
```

The painters, in `drawBox.ts`:

```ts
--8<-- "stoat/src/steps/05-tree/drawBox.ts"
```

The backdrop needs no painter: it is a mark with a rect pose and a `fill`, which the default painter from
Chapter 2 draws as a rectangle.

After the scene is made, the tree changes through these methods on the scene, each one undo step:

| Method | What it does |
|---|---|
| `add(spec)` | Makes a node under `spec.parent`, or as a root, at `spec.index` among its siblings or at the end. Returns its id. |
| `move(id, parent, index?)` | Puts a node under another parent, or among the roots for `null`. |
| `reorder(id, index)` | Moves a node among its siblings. Its parent never changes. |
| `remove(id)` | Removes the node and its whole subtree, and every node that derives from any of them. |

An index is where the node ends up, counted in the list without it, so `reorder(id, 0)` sends a node to the
back. `move` changes the links and nothing else: the node keeps its stored pose, which is now read from its new
parent. The section below explains why that makes it jump on screen, and `rebaseLocalPose` answers the pose that
keeps it in place. A node that derives from another, such as a connector that follows two boxes, goes with it
when it is removed; Chapter 25 covers derived nodes. The edits refuse a cycle and a locked node by throwing
before they change anything.

Three reads walk the tree: `scene.childrenOf(id)` answers a node's children in child order, and an empty list
for a node with none; `scene.ancestorsOf(id)` answers its parent, its parent's parent, and so on up to a root;
and `scene.roots` lists the roots.

Changing a scene from code properly means ops, which Chapter 6 covers; `group` and `ungroup` as commands are
Chapter 8's. [The tree](reference/03-the-scene/03-the-tree.md) has every edit, what each refuses, and what a
removal takes with it.

## Local poses and frames

A child's pose is **local**: it is measured in its parent's frame, not in the world. Each label's pose is
`{ x: 0, y: 0, width: 120, height: 80 }`, the same for all three, because each is measured from its own box's
corner. The Work box's pose is `{ x: 10, y: 10, … }`, measured from the group's corner at (210, 30), so it is
drawn at (220, 40) in the world, where Chapter 4 drew it.

A **world** pose is the stored pose folded through every frame above it. `worldPoseOf(scene, id)` answers it:
for the Work box's label, that is the label's pose carried through the Work box and then through the group. Code
that reasons about where things are on the page reads world poses, and every pose it writes back is local.

So a parent's pose is a **frame** for its children, and moving the frame moves them. "Move group" writes one
pose, the group's, and both of its boxes and their labels come down with it:

```tsx
--8<-- "stoat/src/steps/05-tree/Stoat.tsx:move-group"
```

The view can pan only as far as `PAN_LIMIT`, Chapter 3's page with 200 world units around it, and this chapter
has no way to move the group back up. So "Move group" turns itself off before a press would take any part of the
group past that rectangle: `canMoveDown` in `reach.ts` folds the moved pose to world, turned corners included, and
checks its box against the limit. Everything inside the limit can be brought on screen at some pan and zoom, so
the group is never lost.

A rect pose carries two optional fields beyond its box, and a frame passes both to what it holds:

| Field | What it is | What a frame does with it |
|---|---|---|
| `rotation` | A turn in radians about the center of the unrotated box. A positive angle turns the x axis toward the y axis, which is clockwise on screen. | A child's world rotation is its own plus its parent's, and the child swings around the parent's center. |
| `transform` | A skew, or a scale that differs by axis, as `[a, b, c, d]`, applied about the box center before the rotation. | It reaches the child too, and what the child's box and rotation cannot hold lands in the child's own `transform`. |

"Turn group" adds 15 degrees to the group's `rotation`, and the two boxes turn about the group's center, labels
and all. A painter never sees the turn: it draws its node upright, and the canvas applies the rotation around
what it returns, as Chapter 4 said. A frame never scales what it holds when its `width` and `height` change.

What a parent's pose does to its children is the scene's **composition**, a pair of functions that fold a child
into its parent's frame and back out. The default is `RIGID_POSE_COMPOSITION`, which carries offset, rotation,
and `transform`. `RECT_POSE_COMPOSITION` carries only the offset, and `IDENTITY_POSE_COMPOSITION` carries nothing,
so every pose is a world pose. A scene takes its composition as the `composition` option, and Chapter 45 covers
the one for 3D poses.

[Poses and frames](reference/03-the-scene/05-poses-and-frames.md) has the composition contract, envelopes (containers
whose pose follows their children, which are never frames), and what a frame that cannot be inverted does.

## Scene layers

Every node is tagged with a `layer`, and the scene keeps a record for each layer: its id, whether it is visible,
and whether it is locked. `systemLayers` lists them bottom first. Stoat now has two, the locked `'backdrop'` and
the `'boxes'` over it, and the layer names are still the scene's type parameter.

| Kind | Made by | What may change |
|---|---|---|
| System layer | `systemLayers`, when the scene is made. A fixed set. | Visibility, lock, and position. It cannot be renamed or removed. |
| User layer | `scene.addLayer({ id, name })`, at runtime. | Everything, and `removeLayer` removes it with every node on it. |

A layer and a node each have a hidden flag and a locked flag, and the scene combines them into two answers:

| `scene.isHidden(id)` is true when | `scene.isLocked(id)` is true when |
|---|---|
| The node's own layer is hidden, or the node or an ancestor has `hidden`. | The node or an ancestor has `locked`, or the node or an ancestor is on a locked layer. |

A hidden node is not drawn, and picking, selection, and snapping pass over it. A locked node is still drawn,
but it is out of reach: picking passes over it, the selection drops it, and every edit to it throws. That is
what the backdrop's lock is for. It can't be dragged, deleted, or selected by accident, though nothing in Stoat
can drag or delete yet. `scene.unlocked(fn)` lifts the guard for code that has to edit a locked node, and the
scene's `initial` nodes are added with it lifted, which is how the backdrop gets onto its locked layer.

The layer edits are `setLayerVisible` and `setLayerLocked`, and `setHidden` and `setLocked` for one node, each an
undo step. Stoat's panel calls the layer edits from a layer's row and the node edits from a node's. `pickable`,
the third flag, has no setter: a node states it when it is added.

A layer can also be an **annotation layer**, declared with `annotation: true`, for measurements and notes rather
than content. Its nodes draw, save, and undo like any others, but SVG export leaves them out and picking passes
through them.

**Scene layers are not render layers.** A scene layer holds nodes, belongs to the document, and is saved and
undone with it. A render layer, from Chapter 4, is a draw function in one canvas's stack. The scene slot builds
one render layer per scene layer, so a canvas can hide a scene layer in its own view without touching the
document. [Scene layers](reference/03-the-scene/04-scene-layers.md) compares the two, and covers parallax
layers and moving nodes between layers.

## Render order

The scene paints in **render order**: layer by layer from the bottom of the stack, and within a layer the tree
depth-first, a parent before its children and children in child order. So in Stoat the backdrop paints first,
then the Start box and its label, then the group's border, then each of its boxes followed by that box's label.

A child may sit on its parent's layer or a higher one, never a lower one. `add`, `move`, and the layer edits
each throw rather than tag a child below its parent, so no child ever paints underneath its own parent. A child
on a higher layer paints with that layer, above everything below it, and is still its parent's child for every
other purpose.

## Clipping

Nothing clips a node's children unless the node asks. A label longer than its box spills past the box's edge.
A node asks with one of two fields:

| Field | What its children are clipped to |
|---|---|
| `clip: 'outline'` | The node's own outline: for a mark, the silhouette its painter answers; for a group, its box. |
| `clipFromPose` | The path this function returns from the node's world pose. It wins over `clip`. |

A clip covers the node's children and never its own paint, and clips nest, so a node is drawn only where every
clip above it reaches. Picking honors clips too. Stoat's labels fit their boxes, so this step declares no clip.
Chapter 23 covers the rest of what a container does for its children.

## Reading the tree

Two reads give the tree in paint order: `scene.renderOrder()` answers every node id, and `scene.nodesOnLayer(layer)`
answers one layer's nodes. The panel beside Stoat's canvas is the UI kit's `LayerList`: a tree of rows, each with
a visibility checkbox and a lock. `TreePanel` builds its rows from those reads. Each scene layer gets a row, bottom
first, and under it the layer's nodes are nested as `childrenOf` holds them, so the rows read from top to bottom in
the order they paint:

```tsx
--8<-- "stoat/src/steps/05-tree/TreePanel.tsx"
```

A row's toggles show the flags of what the row stands for, and write them through the edits above: the layer
edits for a layer's row, `setHidden` and `setLocked` for a node's. The backdrop's own lock is open while its
layer's is closed, because the node carries no flag of its own. `isLocked` is true for it all the same, since the
lock above it is closed, and the list holds every row under a closed lock in place.

The list draws its lock from an icon registry, where the kit's components look their glyphs up by name. Stoat
mounts one above itself with `IconRegistryProvider`, holding `kitIcons`, the kit's icon tables.

The panel sits in a `Sidebar`, inside a `SidebarPanel` that titles it, and the seam between the canvas and the
sidebar is a `ResizeHandle`. The handle owns no size. Stoat holds the width in state, through `useSeamWidth` in
`sideFit.ts`, and hands it to the sidebar as a CSS custom property, which `Stoat.css` reads. A drag's width shadows
the chosen one until it ends: the handle's `onChange` keeps it, and its `onCancel` drops it, so an Escape puts the
width back as it was chosen and not as the frame showed it. It measures the body with `useElementSize` and shows no more of
that width than the frame leaves beside the canvas, so the seam stays under the pointer and a narrower frame pulls
the sidebar in. `sideFitIn`, in `sideFit.ts`, does that sum, and when the frame cannot hold the canvas, the seam, and
the narrowest sidebar side by side, it answers `stacked`: Stoat marks the body `data-stacked`, and `Stoat.css` puts the
panels under the canvas at the body's full width with no seam. The canvas keeps its size, so a frame narrower than
the canvas still scrolls. A reload forgets the width until Chapter 20 gives Stoat
preferences to keep it in.

`useScene` renders Stoat again on every change to the scene, so the panel follows a layer edit or an undo
without subscribing to anything itself. A layers panel is the tree's other view: the canvas shows where the
nodes are, and the panel shows how they are held.

## The example

This step is Chapter 4's app with a tree in its scene. Each label is a child of its box, drawn by a painter of
its own. A backdrop on a locked layer of its own sits under the boxes. The Work and Done boxes are members of a
group, and "Move group" and "Turn group" each write the group's pose and nothing else. The panel lists it all.

## Testing the step

```tsx
--8<-- "stoat/src/steps/05-tree/Stoat.browser.test.tsx"
```

The tests set the view to 100%, so world units are CSS pixels, and read the canvas back. Moving the group brings
the Work box down over a point that showed the backdrop, while the Start box outside the group stays where it was.
Turning the group swings the Done box over a point below its right end. Hiding the backdrop's layer uncovers the
page, and the panel's rows come in paint order, each at its depth, with the backdrop's layer locked and the
backdrop carrying no lock of its own. They run in a real browser because jsdom has no WebGL, and `expect.poll`
waits for the frame that paints after each click.
