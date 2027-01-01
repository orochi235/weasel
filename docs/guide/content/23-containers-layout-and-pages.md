# 23. Containers, layout, and pages

Chapter 22's actions change the nodes a user has selected. This chapter turns to what a node does for the nodes
inside it. Since Chapter 5, a parent in Stoat has done one thing for its children: its pose is their frame. A node
can declare more than that, and this chapter goes through the rest. Stoat gains a lane that spaces the boxes put into
it, a second page, and an inspector that shows a box in the lane in millimeters.

```weasel-embed
chapter: 23
width: 832
height: 630
```

Press B twice, and "Add box" puts two boxes in the lane, evenly spaced. Drag Start into the lane, and the others make
room while it is still held. "Next page" shows the second page, and "Add page" adds a third.

## What a container does

A **container** is any node with children, a mark as much as a group. Each thing it does for them is a field the
node declares, and a node that declares none only frames them.

| Field | What it does for the children |
|---|---|
| `layout` | Places them, and decides where a node dragged in lands. |
| `clip`, `clipFromPose` | Cuts their paint, and a press on them, to a path. |
| `units` | Names the units their lengths are shown and typed in. |
| `page`, `pageRun` | Makes the node a page, or the run that lays the pages out. |
| `copiesFromPose` | Draws them again under other transforms, which Chapter 25's symmetry is built on. |

`layout`, `clipFromPose`, and `copiesFromPose` hold functions, which a file names by registry key (Chapter 11). The
rest are plain values saved with the node. A container can also pick a level of detail (Chapter 36) and scroll its
children; both are in
[What a container does for its children](reference/03-the-scene/08-what-a-container-does-for-its-children.md).

## Layout strategies

The first field in that table, `layout`, takes a **layout strategy** (`LayoutStrategy<TPose>`). It is an object of
functions, each handed the container's bounds and its children's poses in world coordinates. Between them they
answer these questions:

| Question | Member | Asked by |
|---|---|---|
| Where do the children go? | `childPoses(container, children)`; `arrive` and `depart`, both optional, for children that joined or left | The layout pass, below |
| Where can a drop land? | `getDropTargets(container, children, drop)`, from which `snap.pickTarget` picks one | The move action, each frame of a drag over the container |
| What does the drag show, and write? | `reflowPoses(...)` for the preview; `commitDrop(...)` for the ops on release | The move action |

`@weasel-js/guides` ships the strategies, each a factory:

| Factory | Arrangement | A drop |
|---|---|---|
| `freeform()` | Each child stays where it is. | None: it offers no targets. |
| `tileGrid({ cols, rows })` | One child to a cell. | From outside, takes a free cell; from inside, swaps with the cell's child. |
| `snapPoint({ pattern })` | Children stay where they are. | Snaps to a corner, an edge midpoint, the center, or a grid point. |
| `slots({ arrangement })` | A sequence of slots, spaced again whenever the count changes. | Goes in at a slot, and the rest shift. |
| `pack()` | Shelves, left to right at each child's size, wrapping at the width. | Goes in at the nearest index, and what follows flows on. |
| `quadtree()` | Each child in the smallest quartered cell that fits it. | Takes a free cell of its size. |

Stoat's lane uses `slots`, which takes its positions from an **arrangement**, a function from the container's bounds
and a child count to that many slots. `rowSlots()` answers a line across the container, `gridSlots({ cols })` cell
centers, and `ringSlots()` points around an ellipse. `capacity` caps the container: the scene takes back whatever
edit would put a child past it, a duplicate as much as a drop. A lane is a row of at most four:

```ts
--8<-- "stoat/src/steps/23-containers/lane.ts:lane-layout-key"
```

`slotToPose` decides the pose a child takes in its slot. The default centers it there. The lane's also keeps a tall
box from rising over the title along its top, reading the lane's top edge off the slot, since a slot can carry
anything its arrangement puts on it. The lane's `arrive` answers `null` for anything but a box, which refuses the
edit that brought it.

The lane is a mark, not a group, drawn by a painter of Stoat's own. A press goes to the outermost group above the
node under the pointer (Chapter 22), so boxes in a group would be dragged as the group. Under a mark, each box is
pressed on its own.

The lane names its layout in its spec, but a file cannot hold a function. So the scene's `registry` lists the layout
under a key. `toJSON` finds the function in that table and writes the node's `layoutKey: 'stoat:lane'`, and a load
reads the key back to the function. `toJSON` throws on a layout the registry does not hold. Stoat's document now has a
file of its own, `document.ts`, which ends with what the pages hold when Stoat opens, the lane included, and the
options `useScene` makes the scene from:

```ts
--8<-- "stoat/src/steps/23-containers/document.ts:create-stoat-scene"
```

`scene.setLayout(id, layout)` changes a container's layout as one undo step. It takes a strategy, a registry key,
or `null` for none. [Layout](reference/03-the-scene/09-layout.md) has every member and option.

## The layout pass

Nothing in Stoat calls the lane's layout. The scene runs a container's strategy whenever a live edit adds, removes,
or reorders its children, resizes it, or writes a child's pose. That run is the **layout pass**. It happens inside
the edit, as one more op, so the poses it writes land in the edit's own undo entry, and a subscriber hears of the
edit once, with the container already arranged. "Add box", which now adds to the lane, relies on it:

```ts
--8<-- "stoat/src/steps/23-containers/edits.ts:add-box"
```

It poses the new box past the lane's right edge. By the time the batch closes, `slots` has put it in the last slot
and moved the others over, all inside the one "Add box" entry, so a single undo removes the box and puts the others
back. Undo, redo, and a loaded history never run the pass: they replay the poses it wrote the first time.

The inspector's X and Y on a box in the lane are therefore requests. Typing a value writes the pose, the pass runs on
that write, and the field shows the X of the slot the box ended up in.

**Reflow** is the siblings' move to make room. In Stoat it lands in one frame. A canvas given a `ReflowTransition`,
which `useAnimatedReflow(scene, animator, opts)` builds and `<SceneCanvas reflowTransition>` takes, glides the
displaced children to their places instead. Chapter 41 covers the animator it runs on, and Chapter 42 the glide.

## Drops

A drag into a container goes through the strategy's other members. While the center of what is dragged is over a
container with a layout, the move action asks the strategy for targets, picks one, and shows `reflowPoses` as
previews, so the lane's boxes part before the release. On release it reparents the dragged nodes into the container
and applies `commitDrop`, as one entry. Where containers nest, the innermost one holding that center takes the drop.

Whether a container takes a drop at all is a separate question, answered by the `canDropInto` dep. It is a function
of the parent, the ids that would land, the ids leaving in the same edit, as when a swap trades one child for
another, and the nodes arriving that are not in the scene yet: the copies a duplicate, a clone, or a paste makes, and
the node an insert will. It answers a `DropVerdict`: `true`, `false`, or `{ refuse: string }`. Without the dep, a group takes any drop
and a mark takes none, so the lane needs one:

```ts
--8<-- "stoat/src/steps/23-containers/lane.ts:lane-drops"
```

`false` is a silent no: the drag carries on as though the lane were not there, which is what happens to the group
of Work and Done. A refusal with a reason is drawn: with four boxes in the lane, a fifth held over it shows "The
lane is full" beside the pointer, and a release there moves nothing. Duplicate is disabled for that reason while a
box in the full lane is selected. A strategy can also turn a drop away, by offering
no targets, but only the dep can say why. The dep is asked about every parent, pages included, so it answers `true`
for groups.

A box dragged out of the lane leaves for the container under the release, here its page, and the lane closes the gap
in the same entry.

For a container with no layout, `snapToContainer({ dwellMs, findTarget })` from `@weasel-js/editing` is a move
behavior (Chapter 22) that drops the dragged nodes into a container once the pointer has rested over it for
`dwellMs`. `findTarget(id, worldX, worldY)` answers the parent and the pose to land at, or `null`.

## Clips

Chapter 5 introduced the fields that clip. A container clips its children only when it says so:

| Declared | The children are cut to |
|---|---|
| `clip: 'outline'` | The node's own silhouette: its painter's shape for a mark, its box for a group. |
| `clipFromPose` | The path the function answers for the container's pose. `null` is no clip. |
| Both | `clipFromPose`. |

A clip covers the children and never the container's own paint, clips nest, and a press on a clipped part of a
child finds nothing. `scene.setClip(id, 'outline')` sets the first as an undo step; `clipFromPose` is given when
the node is added, and saved by registry key. Stoat's lane clips nothing, but its pages do: each carries the kit's
`pageClip`, its own rect, so a box left hanging over a page's edge is cut there.

## Units

A pose is stored in world units, whatever its container. `units` changes how a length reads. It is a `UnitScope` with
two parts: `system`, a unit system such as `PIXELS`, `METRIC_MM`, or `IMPERIAL_INCHES` from `@weasel-js/quantity`, and
`scale`, what one of the system's base units is worth in the scope around it. The lane declares
`{ system: METRIC_MM, scale: 4 }`: inside it, a millimeter is four world units. A scope covers the container's
children and not the container, and scopes nest.

A property schema says which of its numbers are lengths and which are positions:

```ts
--8<-- "stoat/src/steps/23-containers/properties.ts:place"
```

Given the document's scope, as in `<SelectionPanel units={DOCUMENT_UNITS}>`, the inspector shows each
number with a `measure` in the scope its node sits in, and converts what is typed back to world units. Start's X
reads 40 px. A lone box in the lane is stored at 220 in the lane's frame and reads 55 mm. A selection spanning
scopes is shown in the scope its nodes share, and a leaf with a `unit` of its own keeps that unit wherever its
node is. [Numbers with units](reference/02-foundations/05-numbers-with-units.md) covers unit systems and scopes.

## Pages

A **page** is a container that declares `page`, and the **page run** is the root that declares `pageRun` and
holds the pages. `createPageRun(scene, pages, options?)` adds both: a group for the run, whose layout places the
pages in a row 40 world units apart (`direction`, `gap`, and `align` change that), and a group per page, whose
pose is its rect and whose clip is `pageClip`. A scene can also start with its pages. `STOAT_SCENE`, above, hands
`useScene` two pages of 600 by 300 as `pages`, and the scene adds the run ahead of `initial`, so a node there can name
a page as its parent.

What is on a page is the page's subtree, posed in the page's frame. The box labeled Later, on page 2, holds the same
pose Start holds on page 1, and is drawn 640 units to the right. Moving, resizing, or reordering a page carries what
is on it without touching a stored pose, and a drag from one page to another reparents the node.

Pages change through page edits, each one undo entry:

| Function | Entry | Does |
|---|---|---|
| `addPage(scene, page, { index? })` | "Add page" | Inserts a page, after the last by default. |
| `removePage(scene, id)` | "Delete page" | Deletes the page and everything on it. |
| `movePage(scene, id, index)` | "Move page" | Moves it in the page order. |
| `resizePage(scene, id, size)` | "Resize page" | Sizes it, and shifts the pages after it. |
| `renamePage(scene, id, name)` | "Rename page" | Names it; unnamed, `pageName(page, index)` answers "Page 1" by its place. |

"Add page" calls `addPage` with an id from `nextPageId(pages)`, which answers one no page has, and the run's
layout places the new page in the same entry.

To read the pages, `pagesOf(scene)` answers them in order with their layout, `placedPagesOf(scene)` answers each with
its world position and `index`, and `pageIdOf(scene, id)` answers the id of the page a node is on, or `null`.
Each row of the "Boxes" list now ends with the name of its page:

```ts
--8<-- "stoat/src/steps/23-containers/SelectionList.tsx:page-of"
```

The run and its pages are **page structure** (`isPageStructure(node)`): drawn, and holding content, but never
picked, selected, or dragged, so a press on Start still presses Start. They are groups with no `data`, so Stoat's
painters now read `node.data?.role`. `page` and `pageRun` save as plain fields, and the run's layout and the page's
clip save under keys every scene's registry carries.

A new node needs a page too. `insertSite(scene, { at })`, which the box tool has asked since Chapter 17, answers
where an insert at a world point lands: `parent`, now the page under the point, and `local(pose)`, that pose in the
page's frame.

A page is not the only place a node can go. Stoat passes `pasteboard: true`, which lets a node sit on no page, at the
top of the tree in world coordinates. The backdrop does, because its layer is under the pages' layer and a child may
not paint below its parent. The links do too, since a link can join boxes on two pages and a page clips what is on
it. A link there paints above the boxes, so `addLink` in `connect.ts` now runs it between the two boxes' outlines
instead of their centers. Chapter 25 makes a link a **follower**, a node that follows others, and the kit's edits
keep a follower on the page its sources share, or in the run when they span pages.
[Pages](reference/03-the-scene/10-pages.md) has the rules for each.

## A paper layer

A page node paints nothing. The white sheet is still a render layer under the scene, as it has been since Chapter 3,
and it is now built from the scene's own pages:

```tsx
--8<-- "stoat/src/steps/23-containers/Stoat.tsx:pages"
```

`createPagesLayer(pages, { fill })` caches what it draws on the identity of `pages`. `placedPagesOf` answers a new
array each call, so Stoat reads the pages through `usePlacedPages(scene)`, which re-renders and hands back a new
array only when a page changes. The layer draws a sheet for every page it is handed, hidden or not, so
`useShownPages`, in `paper.ts`, leaves the hidden ones out.

The view reads the pages too. `pages.ts` has the two answers it takes from them:

```ts
--8<-- "stoat/src/steps/23-containers/pages.ts:page-views"
```

`pageInView(pages, view, size)` is the page a view shows most of, `adjacentPage(pages, id, step, { wrap })` the
one `step` places along, and `fitViewToPage(page, size, view)` the view that shows a page whole. "Fit page" and "Next
page" are made of those. The overview fits `pagesBounds(pages)`, the box around every page, and the grid covers the
same box. Chapter 32's editor frame ships this bookkeeping as hooks, with a page strip.

## Testing the step

```tsx
--8<-- "stoat/src/steps/23-containers/Stoat.browser.test.tsx"
```

The tests pin that a second box added to the lane moves the first, and that one undo takes the box away and puts the
other back, since the reflow is inside the entry. A drag into the lane is one entry too. The inspector shows Later at
the X Start has on page 1, and a box in the lane in millimeters. A saved file reopens with a lane that still lays out,
so its layout came back by its key.
