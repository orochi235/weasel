# 23. Containers, layout, and pages

Since Chapter 5, a parent in Stoat has done one thing for its children: its pose is their frame. A node can
declare more than that. This chapter goes through what a container can do for the nodes it holds, and gives Stoat
a lane that spaces the boxes put into it, a second page, and an inspector that shows a box in the lane in
millimeters.

```weasel-embed
chapter: 23
width: 832
height: 630
```

Press B twice and the lane spaces two boxes. Drag Start into the lane and the others make room while it is still
held. "Next page" shows the second page, and "Add page" adds a third.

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

A **layout strategy** (`LayoutStrategy<TPose>`) is an object of functions, each handed the container's bounds and
its children's poses in world coordinates. Between them they answer three questions:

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

`slots` takes its positions from an **arrangement**, a function from the container's bounds and a child count to
that many slots. `rowSlots()` answers a line across the container, `gridSlots({ cols })` cell centers, and
`ringSlots()` points around an ellipse. `capacity` caps the container: the scene takes back whatever edit would put
a child past it, a duplicate as much as a drop. A lane is a row of at most four:

```ts
--8<-- "stoat/src/steps/23-containers/lane.ts:lane-layout-key"
```

`slotToPose` decides the pose a child takes in its slot. The default centers it there; the lane's keeps a tall box
from rising over the title its painter draws along the top, by having the arrangement carry the lane's top edge on
each slot. A slot can carry anything its `slotToPose` reads.

The lane is a mark that names the layout in its spec, drawn by a painter of Stoat's own. A press goes to the
outermost group above the node under the pointer (Chapter 22), so boxes in a group would be dragged as the
group. Under a mark each box is pressed on its own.

A file cannot hold the function in `layout`. The scene's `registry` lists it under a key, `toJSON` writes the
node's `layoutKey: 'stoat:lane'` by finding the function in that table, and a load reads the key back to the
function. `toJSON` throws on a layout the registry does not hold. Stoat's `file.ts` saves and loads through the
scene, so it is unchanged. The end of `document.ts` has everything the pages hold when Stoat opens, the lane and a box
for the second page among it, and the options `useScene` makes the scene from:

```ts
--8<-- "stoat/src/steps/23-containers/document.ts:create-stoat-scene"
```

`scene.setLayout(id, layout)` changes a container's layout as one undo step. It takes a strategy, a registry key,
or `null` for none. [Layout](reference/03-the-scene/09-layout.md) has every member and option.

## The layout pass

The scene runs a container's strategy whenever a live edit adds, removes, or reorders its children, resizes it,
or writes a child's pose. That run is the **layout pass**. It happens inside the edit, as one more op, so the
poses it writes land in the edit's own undo entry, and a subscriber hears of the edit once, with the container
already arranged.

```ts
--8<-- "stoat/src/steps/23-containers/edits.ts:add-box"
```

"Add box" poses the new box past the lane's right edge. By the time the batch closes, `slots` has put it in the
last slot and moved the others over, all inside the one "Add box" entry, so a single undo removes the box and
puts the others back. Undo, redo, and a loaded history never run the pass: they replay the poses it wrote the
first time. The inspector's X and Y on a box in the lane are therefore requests: typing a value writes the pose,
the pass runs on that write, and the field shows the X of the slot the box ended up in.

**Reflow** is the siblings' move to make room. It lands in one frame unless the canvas has a `ReflowTransition`:
`useAnimatedReflow(scene, animator, opts)` builds one, and `<SceneCanvas reflowTransition>` takes it, so displaced
children glide to their places. Chapter 41 covers the animator it runs on and Chapter 42 the glide itself; Stoat leaves it off.

## Drops

While the center of what is dragged is over a container with a layout, the move action asks the strategy for
targets, picks one, and shows `reflowPoses` as previews, so the lane's boxes part before the release. On release
it reparents the dragged nodes into the container and applies `commitDrop`, as one entry. Where containers nest,
the innermost one holding that center takes the drop.

Whether a container takes a drop at all is a separate question, answered by the `canDropInto` dep:
`(parent, ids) => DropVerdict`, where a `DropVerdict` is `true`, `false`, or `{ refuse: string }`. Without the
dep, a group takes any drop and a mark takes none, so the lane needs one:

```ts
--8<-- "stoat/src/steps/23-containers/lane.ts:lane-drops"
```

`false` is a silent no: the drag carries on as though the lane were not there, which is what happens to the group
of Work and Done. A refusal with a reason is drawn: with four boxes in the lane, a fifth held over it shows "The
lane is full" beside the pointer, and a release there moves nothing. The dep is asked about every parent, pages
included, so it answers `true` for groups. A strategy can also turn a drop away, by offering no targets, but
only the dep can say why. A box dragged out of the lane leaves for the container under the release, here its
page, and the lane closes the gap in the same entry.

For a container with no layout, `snapToContainer({ dwellMs, findTarget })` from `@weasel-js/editing` is a move
behavior (Chapter 22) that drops the dragged nodes into a container once the pointer has rested over it for
`dwellMs`. `findTarget(id, worldX, worldY)` answers the parent and the pose to land at, or `null`.

## Clips

A container clips its children only when it says so:

| Declared | The children are cut to |
|---|---|
| `clip: 'outline'` | The node's own silhouette: its painter's shape for a mark, its box for a group with no path. |
| `clipFromPose` | The path the function answers for the container's pose. `null` is no clip. |
| Both | `clipFromPose`. |

A clip covers the children and never the container's own paint, clips nest, and a press on a clipped part of a
child finds nothing. `scene.setClip(id, 'outline')` sets the first as an undo step; `clipFromPose` is given when
the node is added, and saved by registry key. The lane clips nothing. The step's clips are its pages': each
carries the kit's `pageClip`, its own rect, so a box left hanging over a page's edge is cut there.

## Units

A pose is stored in world units, whatever its container. `units` changes how a length reads. It is a
`UnitScope`: `system`, a unit system such as `PIXELS`, `METRIC_MM`, or `IMPERIAL_INCHES` from `@weasel-js/core`,
and `scale`, what one of the system's base units is worth in the scope around it. The lane above declares
`{ system: METRIC_MM, scale: 4 }`: inside it, a millimeter is four world units. A scope covers the container's
children and not the container, and scopes nest.

A property says which of its numbers are lengths:

```ts
--8<-- "stoat/src/steps/23-containers/properties.ts:place"
```

Given the document's scope, as in `<SelectionPanel units={DOCUMENT_UNITS}>`, the inspector shows each
`measure: 'length'` number in the scope its node sits in, and converts what is typed back to world units. Start
reads X 40 px. A lone box in the lane is stored at 220 in the lane's frame and reads 55 mm. A selection spanning
scopes is shown in the scope its nodes share, and a leaf with a `unit` of its own keeps that unit wherever its
node is. [Numbers with units](reference/02-foundations/05-numbers-with-units.md) covers unit systems and scopes.

## Pages

A **page** is a container that declares `page`, and the **page run** is the root that declares `pageRun` and
holds the pages. `createPageRun(scene, pages, options?)` adds both: a group for the run, whose layout places the
pages in a row 40 world units apart (`direction`, `gap`, and `align` change that), and a group per page, whose
pose is its rect and whose clip is `pageClip`. A scene can also start with its pages: `STOAT_SCENE`, above, hands
`useScene` two pages of 600 by 300 as `pages`, which adds the run ahead of `initial`, so a node there can name a
page as its parent.

What is on a page is the page's subtree, and its pose is in the page's frame. Later, on page 2, holds the pose
Start holds on page 1, and is drawn 640 units to the right. Moving, resizing, or reordering a page carries what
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
layout places the new page in the same entry. Reading goes through `pagesOf(scene)`, which answers the pages in
order, `placedPagesOf(scene)`, each page with its world position and `index`, and `pageIdOf(scene, id)`, the
page a node is on or `null`:

```ts
--8<-- "stoat/src/steps/23-containers/SelectionList.tsx:page-of"
```

The run and its pages are **page structure** (`isPageStructure(node)`): drawn, and holding content, but never
picked, selected, or dragged, so a press on Start still presses Start. They are groups with no `data`, which is
why Stoat's painters now read `node.data?.role`, the list gives them no row, and the "Paint order" panel says
"(page run)" and "(page)" after their names. Both save as plain fields, with the run's layout and the page's clip
under keys every scene's registry carries.

A new node needs a page too. `insertSite(scene, { at })` answers where an insert at a world point lands:
`parent`, the page under the point, and `local(pose)`, that pose in the page's frame. The box tool's commit in
`BoxInsert.tsx` now adds its box there.

Stoat passes `pasteboard: true`, which lets a node sit on no page, at the top of the tree in world coordinates.
The backdrop is one: its layer is under the pages' layer, and a child may not paint below its parent. The links
are too, since a link can join boxes on two pages and a page clips what is on it. Chapter 25 makes a link a
**follower**, a node that follows others, which the kit's edits keep on the page its sources share, or in the
run when they span pages. [Pages](reference/03-the-scene/10-pages.md) has the rules for each.

## A paper layer

A page node paints nothing. The white sheet is a render layer under the scene, as it has been since Chapter 3,
now built from the scene's own pages:

```tsx
--8<-- "stoat/src/steps/23-containers/Stoat.tsx:pages"
```

`createPagesLayer(pages, { fill })` caches what it draws on the identity of `pages`. `placedPagesOf` answers a new
array each call, so the step reads them through `usePlacedPages(scene)`, which re-renders and hands back a new
array only when a page changes. Hiding a page hides what is on it, and a layer handed that page would still draw its
sheet, so `useShownPages`, in `paper.ts`, leaves out the pages whose node is hidden. `pages.ts` has the two answers the
view takes from the pages:

```ts
--8<-- "stoat/src/steps/23-containers/pages.ts:page-views"
```

`pageInView(pages, view, size)` is the page a view shows most of, `adjacentPage(pages, id, step, { wrap })` the
one `step` places along, and `fitViewToPage(page, size, view)` the view that shows a page whole. "Fit" and "Next
page" are those three, and the overview fits `pagesBounds(pages)`, the box around every page. Chapter 32's
editor frame ships this bookkeeping as hooks, with a page strip.

## The example

`document.ts` is new: it holds the options `useScene` makes the scene from, pages and their content included.
`lane.ts` holds the lane's layout and its drop rule, and `pages.ts` the page reads. "Add box" now adds to the lane instead of counting out a row of its own, and is disabled, with the
reason, once the lane is full. `commands.ts` gains "Next page" and "Add page", each a glyph on the toolbar and a
row in a menu, "View" and "Edit". Each page has its caption, and each row of the "Boxes" list ends with the name of
its page. The grid covers the box around all the pages. A link at the top of the tree paints above the pages and
the boxes on them, so `addLink` in `connect.ts` runs it between the two boxes' outlines, which `outline.ts` finds,
and adds none between boxes that touch.

## Testing the step

```tsx
--8<-- "stoat/src/steps/23-containers/Stoat.browser.test.tsx"
```

The first test pins that the lane places a box added past its edge, that a second box moves the first, and that
one undo reverses both, because the reflow is inside the entry. The second pins a drag into the lane: Start takes
the first slot, the box already there takes the second, and the history gains one entry. The third reads the
inspector: Later, on page 2, shows the X Start has on page 1, and a box in the lane shows its X in the lane's
millimeters. The fourth pins "Add page" as one entry that undo removes. The fifth saves, undoes, and reopens,
then adds a box to show the lane's layout came back by its key. The last hides a page, then the page run, then the
layer, and checks that each takes the page's caption with it and that undo brings it back. They run in a real
browser because the canvas needs WebGL, in a viewport wide enough for the whole canvas beside the panels.
