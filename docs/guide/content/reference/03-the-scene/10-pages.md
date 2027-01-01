---
packages: [core]
---

# 3.10 Pages

A **paged** scene lays out a document's pages as nodes in one world space, so one scene, one view, and one
history serve every page. Its structure is a **page run**, a root group that places its pages in a row or a
column, and under it one **page** node per page, a group whose pose is the page's rect and which frames and
clips what is on it. A scene with no page run is **continuous**: its content sits at the top of the tree with
no sheets. Nothing records the mode apart from the structure: a scene is paged exactly when it has a page run.

Everything on this page comes from `@weasel-js/core`, and most of it from `@weasel-js/core/engine` too; the
table says which. None of it needs React.

| Names | Import from |
|---|---|
| `Page`, `PlacedPage`, `PageLayoutOptions`, `layoutPages`, `pageLayoutFault`, `pageName`, `pageAt`, `pageOfBounds`, `pageHolding`, `adjacentPage`, `pagesBounds` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `PageInfo`, `PageRunInfo`, `PagesDoc`, `PageTreeReader`, `CreatePageRunOptions`, `createPageRun`, `replacePages`, `onePage`, `isPaged`, `pageRunOf`, `pageIdOf`, `pageNodeOf`, `pagesOf`, `placedPagesOf`, `pagesDocFault`, `PAGES_DOC_KEY`, `InitialPages` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `PAGE_RUN`, `pageRunLayout`, `PAGE_CLIP`, `pageClip` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `placeOnPages`, `addOnPages`, `PlaceOnPagesOptions`, `followerHome`, `pasteboardOn` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `isFollower`, `rehomedFollowers`, `keepOnPage`, `placedPage`, `groupingSite`, `GroupingSite` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `isPageStructure`, `withoutPageStructure`, `contentRoots`, `nodeGates` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `setPages`, `addPage`, `removePage`, `movePage`, `resizePage`, `renamePage`, `nextPageId`, `pageMembers`, `PageEditOptions` | `@weasel-js/core` |
| `adoptLegacyPages`, `fitViewToPage`, `pageInView`, `createPagesLayer`, `PagesLayerOptions`, `insertParent`, `usePlacedPages` | `@weasel-js/core` |

How a container's pose frames its children, and clipping in general, are
[§3.8](08-what-a-container-does-for-its-children.md). Layout strategies in general, and the pass that runs
them, are [§3.9](09-layout.md). The `setPage` and `setPageRun` scene methods that write the `page` and `pageRun`
fields are [§3.11](11-document-values.md). Reparenting, removal, and the rule for which parent takes which
children are [§3.3](03-the-tree.md); `followerHome`, `pasteboardOn`, and `rehomedFollowers` are tabulated in
[§3.7](07-derived-nodes.md). Ops and batches are [§3.12](12-changing-a-scene.md); the view and
`fitViewToBounds` are [§4.7](../04-drawing/07-the-view.md); render layers are
[§4.5](../04-drawing/05-render-layers-and-slots.md); saving is
[§3.19](19-saving-and-loading.md).

## The page run and its pages

Two optional node fields make the structure. Each is a plain declared field, saved with the node.

| Field | On | Shape | Meaning |
|---|---|---|---|
| `pageRun` | A root | `PageRunInfo` | Makes the root the page run: the container that lays out its child pages with `pageRunLayout`. |
| `page` | A child of the run | `PageInfo` | Makes the node a page: a sheet whose pose is its rect, framing what is on it. |

| Type | Fields |
|---|---|
| `PageRunInfo` | Every `PageLayoutOptions` field but `origin`, and `pasteboard?: boolean`: content may sit outside every page, in world space. Default off. The run's pose frames the pages and determines their layout origin. |
| `PageInfo` | `id?`, the page's id when its node's id differs (a node already held the page's id when the page was made); `name?`; `meta?: Readonly<Record<string, unknown>>`, entries each under its owner's key (`'diagram:graph'`). |
| `Page` | `id`, `name?`, `width`, `height` (world units), `meta?`. A page as the page edits and `layoutPages` take it. |
| `PlacedPage` | A `Page` and `x`, `y`, where it sits in world space, and `index`, its place in the page order. |
| `PagesDoc` | `pages: readonly Page[]` in order, and `layout?: PageLayoutOptions`. What `pagesOf` reads off the nodes and `setPages` writes back. |

`createPageRun` builds the structure, or a scene starts with it: `useScene` and `createScene` take `pages`, an
`InitialPages` (a `PagesDoc` with `createPageRun`'s `layer` and `pasteboard`), and add the run ahead of `initial`,
outside history, so an initial node can name a page as its parent. `usePlacedPages(scene)` answers `placedPagesOf`
in a component, re-rendering it and handing back a new array only when a page changes. The run and each page are `kind: 'group'` nodes with `data: undefined`,
whatever the scene's `TData`, so a reader of every node's `data` meets them too. Both carry `pickable: false`.
The run declares `layout: PAGE_RUN_LAYOUT`, the value `pageRunLayout()` returns; each page declares
`clipFromPose: pageClip`.

- **A page has two ids.** Its page id (`Page.id`) is what every page edit and page read takes. Its node id is
  the same unless another node already held it when the page was made, in which case the node gets a fresh id
  and `PageInfo.id` records the page id. `pageNodeOf` maps one to the other.
- **The run's layout places pages and nothing else.** `PAGE_RUN_LAYOUT.childPoses` lays out the children that
  carry `page`, in child order, by `layoutPages` from the run's own corner, with the direction, gap, and align
  its `pageRun` field states. A child that is not a page, such as a connector following content on two pages,
  is left where it is. Its drag members offer no drop targets and commit nothing, so page order changes only
  through the page edits.
- **A page clips at its edges.** `pageClip(pose)` is the page's own rect as a `Path`. Content overhanging a page
  is cut there, so a pick in the overhang finds nothing.
- **Both are registered under kit keys.** Every scene's registry carries `PAGE_RUN` (`'core:pageRun'`) in its
  `layout` table and `PAGE_CLIP` (`'core:pageClip'`) in its `clipFromPose` table, so a paged scene saves and
  loads with no registry of the consumer's.
- **Layer locks pass the structure by.** A page or the run ignores the lock on its layer; only its own `locked`
  counts. Locking the paper's layer neither locks the pages nor what is on them, and still lets an insert or a
  move land on a page. A page's own `locked` locks it and its subtree. Hiding the paper's layer leaves the
  content drawn, still clipped to its page.
- **Adding page structure ignores a locked layer.** `scene.add` refuses a locked layer for every other spec.

### Laying pages out

```ts
function layoutPages(pages: readonly Page[], options?: PageLayoutOptions): PlacedPage[];
```

Places the pages in order, each `gap` past the one before along the run. With the defaults the first page's
top-left corner is the world origin. Throws on two pages with one id, and on options `pageLayoutFault` refuses.

| `PageLayoutOptions` | Default | Meaning |
|---|---|---|
| `direction` | `'row'` | `'row'` or `'column'`: which way the pages run. |
| `gap` | `40` | World units between neighbors. |
| `align` | `'start'` | `'start'`, `'center'`, or `'end'`: where a page sits across the run, against the largest page. |
| `origin` | `{ x: 0, y: 0 }` | Where the first page's run starts. |

`pageLayoutFault(value)` answers what is wrong with `value` as these options, as a phrase that follows its
name ("has a `gap` that is not a finite number"), or `null`. Keys it does not know are left alone.
`pagesDocFault(value)` does the same for a `PagesDoc`: each page an object with a string id, a finite size no
less than 0, a string name or none, and an object `meta` or none, no id twice, and a layout
`pageLayoutFault` accepts.

## Membership is the tree

What is on a page is the page's subtree; nothing measures it to decide. Content's stored pose is in its page's
frame, so moving, resizing, or reordering a page carries what is on it without rewriting a stored pose. A drag
from one page to another reparents the dragged node into the other page
([§6.2](../06-editing/02-transforming.md)).

| Function | Answers |
|---|---|
| `isPaged(scene)` | Whether the scene has a page run. |
| `pageRunOf(scene)` | The root carrying `pageRun`, or `null`. |
| `pageIdOf(reader, id)` | The page id of `id`'s nearest ancestor that is a page, or of `id` itself when it is one. `null` off every page. Takes any `PageTreeReader` (`get(id)` answering `parent` and `page`); a `Scene` is one. |
| `pageNodeOf(scene, pageId)` | The node of the page whose page id is `pageId`, or `null`. |
| `pagesOf(scene)` | The pages and their layout as a `PagesDoc`, read off the nodes, each page's size from its pose. `layout.origin` appears only when the layout origin is away from `(0, 0)`. `null` without a run. |
| `placedPagesOf(scene)` | The pages as `PlacedPage`s, each at its composed world position. Empty without a run. |
| `placedPage(scene, id)` | The `PlacedPage` with page id `id`, or `null`. |
| `pageMembers(scene, placed?)` | A map from each page id to the page's children. `placed` defaults to `placedPagesOf(scene)`. A third argument, a descriptor, is not read. |
| `contentRoots(scene, ids?)` | The tops of what the document holds, from `ids` (default the roots): each id, but the run and each page replaced by what it holds, in order. What a file writes. |

### Which parent takes what

The one rule for whether a parent takes children, by drop, insert, or paste, is `childVerdict` in
[§3.3](03-the-tree.md#drop-rules). For pages it adds two clauses:

- **The page run takes only followers that span pages,** and no insert: every id must be a follower whose
  follower rule puts it on no single page.
- **A page, and any container on one,** refuses a follower whose follower rule puts it on another page.

`insertParent(scene, into, canDropInto?, at?)` is where an insert lands: `into` when it exists and admits the
insert; else, in a paged scene, the page under `at` when it admits one, or failing that the nearest page that
does; else `null`, the top of the tree. A container or page that refuses with a reason (`DropRefusal`) takes the
insert nowhere: `insertSite` answers `refused`, with the `refusal`. With no page under `at` and the pasteboard on, no page is chosen.

## Page structure

The run and every page are **page structure** (`isPageStructure(node)`: the node has `page` or `pageRun`).
Structure is drawn, and its content is in reach, but the ordinary scene tools never act on the node itself.
Page changes go through the page edits below.

| Where | What it does with structure |
|---|---|
| The scene's selection | `setSelection` drops it, with anything locked or hidden. |
| Picking | Never hits it. An ancestor chain for a nested hit skips it, and a press on content stops climbing at it, so what is on a page is pressed as if at the root. |
| Action operands | `withoutPageStructure(scene, ids)` takes it out, returning `ids` itself when it holds none. Selection-driven actions read their operands through it. |
| Swapping | Two nodes either of which is structure cannot swap. |
| `nodeGates(scene)` | Its `structure(id)` answer is `isPageStructure` for that node alone, not its subtree. |

## Followers and the pasteboard

A **follower** is a node whose `dependsOn` names at least one node (`isFollower`). In a paged scene a follower
lives where what it follows is: the page every node it follows is on, or the page run when they span pages or
one is on none. That is the **follower rule**; [§3.7](07-derived-nodes.md) tabulates the functions that answer
it, `followerHome`, `pasteboardOn`, and `rehomedFollowers`.

- **A follower of a follower** comes out on the same page whichever is resolved first. A cycle of followers
  goes to the run.
- **Removing a node removes its followers,** so deleting a page deletes what is on it and every follower of
  any of that, wherever it lives ([§3.3](03-the-tree.md#what-a-removal-takes)).

The **pasteboard** is the run's `pasteboard` setting: with it on, content may sit outside every page, at the
top of the tree. With it off, content placed in the gap or beyond the pages goes onto a page.

| Helper | What it answers |
|---|---|
| `keepOnPage(pageRect, bounds)` | `{ dx, dy }`, the smallest shift that leaves at least 1 world unit of `bounds` on `pageRect`, or all of it when `bounds` is thinner than that. `{ dx: 0, dy: 0 }` for a box already on the page. |
| `groupingSite(scene, ids, bounds)` | `{ parent, shift }`, where a new group of `ids` goes. Their lowest common ancestor, unless that is the run; else, in a paged scene, the page `bounds` falls on, shifted by `keepOnPage` with the pasteboard off; else the top of the tree, which is also where the group goes with the pasteboard on and `bounds` off every page. The one rule for Group and the boolean group. |

A `scene.setPageRun` that changes the direction, gap or align writes each page's new place itself, in the same
undo entry, so the pages are in place while a caller's batch is still open. Turning the pasteboard off through it
also puts whatever sits at the top of the tree onto the pages (`placeOnPages`), in the same undo entry, against the
new layout when one call changes both.

## Page edits

Each edit is one undo entry and writes the page nodes itself, each at the place `pageRunLayout` gives it, so
the pages are in place while a caller's batch is still open. What is on a page goes with it, stored poses
untouched.

| Function | Default label | What it does | Throws |
|---|---|---|---|
| `createPageRun(scene, pages, options?)` | "Add pages" | Adds the run and a page node per page. Returns the run's id. | On a page with a bad id or size; on layout options `pageLayoutFault` refuses (from `layoutPages`); on a scene that already has a run. |
| `setPages(scene, next, options?)` | "Set pages" | Makes the pages `next`: kept pages are resized, renamed, and reordered; new ones added; dropped ones deleted with what is on them and their followers. The run's settings follow `next.layout`, keeping its `pasteboard`. | On a page list `pagesDocFault` refuses, writing nothing. |
| `addPage(scene, page, options?)` | "Add page" | Inserts `page` at `options.index`, default after the last. An index past either end, `±Infinity` included, is held to it. | On a page id already in use; on a `NaN` index. |
| `removePage(scene, id, options?)` | "Delete page" | Deletes the page, what is on it, and every follower of any of that. | On an unknown id. |
| `movePage(scene, id, index, options?)` | "Move page" | Moves the page to `index` in the page order, held to either end. | On an unknown id; on a `NaN` index. |
| `resizePage(scene, id, size, options?)` | "Resize page" | Gives the page `size.width` and `size.height`. What is on it keeps its place on it; the pages after it shift. | On an unknown id. |
| `renamePage(scene, id, name, options?)` | "Rename page" | Renames the page; `''` removes its name. | On an unknown id. |
| `replacePages(scene, pages, options?)` | None | Empties the scene, locked content and the old run included, and makes a new run of `pages.pages` laid out by `pages.layout`. Returns the run's id. One undo entry, joining the caller's batch when there is one (New, Open). A page list or layout it refuses throws before anything changes. | As `createPageRun`. |

`nextPageId(pages)` answers an id none of `pages` has: `page-1`, `page-2`, and so on. `onePage(size, id?)` is a
`PagesDoc` of one page of `size` under `id`, default `'page-1'`: what a new document starts as.

| `PageEditOptions` | Default | Meaning |
|---|---|---|
| `label` | Per edit, above | The undo entry's label. |
| `descriptor` | `AUTO_POSE_DESCRIPTOR` | What measures each root when `setPages` puts content from the top of the tree onto the pages. Read nowhere else. |

| `CreatePageRunOptions` | Default | Meaning |
|---|---|---|
| The `PageLayoutOptions` fields | As above | The run's bounds are computed from `origin` and the laid-out pages. Direction, gap, and alignment are stored in `pageRun`. |
| `pasteboard` | Off | Stored in `pageRun`. |
| `layer` | The lower of the first layer that takes an insert (`insertLayerOf`) and the lowest layer a root is on, locked or not | The layer the run and its pages go on, since nothing may sit below its parent. An insert onto a page whose layer is locked goes on the first unlocked, shown layer above it. |

`replacePages` takes only `pasteboard` and `layer`; its layout comes from the `PagesDoc`.

- **A continuous scene becomes paged through any edit that adds a page.** `setPages`, and `addPage` through
  it, give a scene with no run a new one and put everything it held onto the pages (`placeOnPages`). The same
  happens to whatever was added at the top of the tree while a run had no pages, when it gets one again.
- **An edit naming a page on a continuous scene throws** (`removePage`, `movePage`, `resizePage`,
  `renamePage`) and records nothing.
- **A page's `meta` rides every edit.** The page edits carry it, `pagesOf` and `placedPagesOf` copy it, and undo
  restores it.

### Pages saved as a document value

Before pages were nodes, a scene kept its page list as the document value `PAGES_DOC_KEY` (`'core:pages'`), a
`PagesDoc`. `adoptLegacyPages(scene, options?)` converts one: it makes that value the scene's pages with
`setPages`, which puts what the scene holds on them, then drops the value. It is how the document loads, not an
undo step. It returns `false`, changing nothing, when there is no value; drops a value left beside an existing
run and returns `false`; and throws, changing nothing, on a value `pagesDocFault` refuses. `options.descriptor`
is passed through to `setPages`.

## Working with placed pages

These read a list of `PlacedPage`s, usually `placedPagesOf(scene)`. All coordinates are world units.

| Function | Answers |
|---|---|
| `pageAt(pages, point)` | The page under `point`, or `null` between and outside them. A point on an edge is on the page. |
| `pageOfBounds(pages, bounds)` | The page a world box is on: the one it overlaps most by area, the earlier of two that tie, `null` for none. A box of no area (a straight line) ranks by the length of it on the page. A box with extent only touching a page's edge is off it. |
| `pageHolding(pages, bounds)` | The page `pageOfBounds` answers, else the nearest by box-to-box gap, the earlier of two equally near. `null` only with no pages. For where every object must land on some page, such as an export. |
| `adjacentPage(pages, current, step, { wrap? })` | The page `step` places along the order from the page with id `current` (`1` next, `-1` previous). `null` past either end unless `wrap`. With `current` not in the list, a step forward starts at the first page and a step back at the last. `null` with no pages. |
| `pagesBounds(pages)` | The box around every page, or `null` with none. |
| `pageName(page, index)` | The page's own name, else "Page" and its place (`Page 1` for index 0). |
| `pageInView(pages, view, viewportDims)` | The page the view shows most of: `pageOfBounds` of the visible world rect, or `null` when none shows. |
| `fitViewToPage(page, viewportDims, currentView, options?)` | The `View` that shows `page` whole: `fitViewToBounds` on its rect, with the same options. `null` for a page with no extent. |

### `createPagesLayer`

```ts
function createPagesLayer(pages: readonly PlacedPage[], options: PagesLayerOptions): RenderLayer<unknown>;
```

A world-space render layer that paints each page as a filled rect, to sit under the scene. Its commands are
cached on `pages` and `fill`; build it again when either changes.

| `PagesLayerOptions` | Default | Meaning |
|---|---|---|
| `fill` | Required | Each page's color: one string for all, or `(page) => string`. |
| `id` | `'pages'` | The layer's id. |
| `label` | `'Pages'` | The layer's label. |

### Putting content on pages

```ts
function placeOnPages(scene, roots: readonly NodeId[], options?: PlaceOnPagesOptions): void;
function addOnPages(scene, specs: readonly AddNodeSpec[], options?: PlaceOnPagesOptions): NodeId[];
```

`placeOnPages` moves each of `roots`, in order, into the page its world bounds belong on, keeping its subtree's
world place. It is how content from a format that places things in the world, such as an opened file, goes
onto the pages. `addOnPages` adds `specs` in world space, places the roots among them that way, and returns
every added id in order. Call either inside the caller's batch.

| `PlaceOnPagesOptions` | Default | Meaning |
|---|---|---|
| `descriptor` | `AUTO_POSE_DESCRIPTOR` | What measures each root, as an insert does. |
| `pageOf(root)` | None | The page id a root was on where it was read from. A root it names goes on that page, unmoved. One naming a page the scene lacks, `null`, or `undefined` goes by its bounds. A follower goes by the follower rule whatever it names. |

Where each root goes:

| Root | Pasteboard off | Pasteboard on |
|---|---|---|
| Named by `pageOf`, following none | That page, unmoved. | The same. |
| Overlapping a page | The page it overlaps most (`pageOfBounds`), shifted by `keepOnPage` when less than 1 unit of it is on that page. | The page it overlaps most, unmoved. |
| Off every page | The nearest page (`pageHolding`), shifted by `keepOnPage`. | Left where it is, at the top of the tree. |
| A follower | The page the follower rule gives once the other roots have landed, else the run, whatever `pageOf` names. | The same. |
| A follower nested in a root, or in the run following what lands | Once the roots have landed, the page the follower rule gives, else the run, when that is not where it is; keeping its world place. | The same. |

- **A scene without pages is left alone,** and the run itself, or an id that is not a root, is skipped.
- **Locks do not stop it.** A locked root, or one on a locked layer, moves all the same.
- **A root below the pages' layer rises to it.** One on a lower layer than its page is raised onto the page's
  layer, and of its descendants only those that would then sit below their parent; one at or above keeps its layers.
- **A singular frame stops it.** A root whose page's frame does not invert, where it could not keep its
  place, stays where it is.

## Read from

`packages/core/src/core/pages/`: `pages.ts`, `pageNodes.ts`, `pageEdits.ts`, `pageClip.ts`,
`pagePlacement.ts`, `placeOnPages.ts`, `pageRunLayout.ts`, `pagesLayer.ts`, `fitViewToPage.ts`,
`legacyPages.ts`, `pagedFixture.ts`, and the tests `pages.test.ts`, `pageNodes.test.ts`, `pageEdits.test.ts`,
`pageGates.test.ts`, `pagePlacement.test.ts`, `pageRunLayout.test.ts`, and `legacyPages.test.ts`;
`packages/core/src/core/scene/`: `nodeGates.ts`, `nodeTypes.ts`, `types.ts` (`remove`, `removeMany`),
`lockGuard.ts`, `nestedHit.ts`, `treeEdits.ts`, `stackIndex.ts`, `kitRegistry.ts`, and `scene.ts`;
`packages/core/src/canvas/hitTargets/pressTarget.ts`, `adapterPickSource.ts`, and `deps/insertParent.ts`;
`packages/core/src/interactions/actions/targets/admitsChild.ts`, `canSwap.ts`, and `defaults/requiresOperands.ts`;
`packages/registry/src/signals/freshId.ts`; and `packages/core/src/barrel/viewport.ts`, `barrel/editingSeams.ts`,
`barrel/scene.ts`, and `import-shims/engine.ts` for the exports (2026-12-12).

Not yet covered here, and still to be read from the source: where a paste into a paged scene puts each root
(`canvas/sceneAdapter/pasteOnPages.ts`), and how the move action decides a drag's new page and rehomes followers
(`interactions/actions/transforms/followerMoves.ts`, and `packages/editing/src/actions/move/commit/reparent.ts`).
