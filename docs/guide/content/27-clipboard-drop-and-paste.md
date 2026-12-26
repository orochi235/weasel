# 27. Clipboard, drop, and paste

Every node in Stoat so far was made inside it: by the starting document, by a tool, or by an action. This chapter
covers content that arrives from outside a canvas: a copy pasted from this document or another one, a file dropped
from the desktop, and an item dragged in from the page around the canvas. Each arrives as a gesture, which the
dispatcher routes to an action as it routes a click, and a registry of **content handlers** decides what becomes
nodes. Much of it has been on since Chapter 17, when `presets.draw` brought the `clipboard` and `ingest` presets.
This step gives the clipboard actions the dep they were waiting for, and adds a palette of stencils to drag from.

```weasel-embed
chapter: 27
width: 832
height: 632
```

Select Start and press Copy, then Paste: a second Start lands 12 units right of and below the first, with its
label, as one "Paste" entry. Cmd+C and Cmd+V on a Mac, or Ctrl+C and Ctrl+V elsewhere, do the same through the
system clipboard, and reach a copy of Stoat open in another tab. Drop an image file from the desktop onto the
page. Drag Note from the row of stencils onto the page, or click it.

## Copy, cut, paste

The `clipboard` preset registers the actions Chapter 22 listed: `clipboard.copy` on Mod+C, `clipboard.cut` on
Mod+X, and `clipboard.paste`, which has no key. None of them touches a scene. Each calls the `clipboard` dep, and
the kit sources none, because building one takes an adapter and a reading of the selection that only the app has.
So from Chapter 17 until now all of them answered `NotApplicable`, and Mod+C did nothing. Stoat publishes the dep
here:

```ts
--8<-- "stoat/src/steps/27-clipboard/clipboard.ts:use-stoat-clipboard"
```

`useSceneAdapter` is Chapter 10's adapter over the scene, and it carries what a clipboard needs:
`snapshotSelection(ids)` captures nodes as plain data, and `commitPaste` builds new nodes from a snapshot.
`useClipboardOps` holds the last copy, and pastes it as one batch labeled "Paste": an insert for each new node, and
a selection of them all. `pasteInto` names the container a paste lands in, read at each paste. Stoat answers with
the `insertInto` dep, which holds the group a canvas has entered (Chapter 22), as a canvas's own adapter does, so
the Paste button lands a copy where Cmd+V does. Stoat calls the hook above both canvases, so the canvas and the
overview share one copy. The wrapper around `copy` renders Stoat again, since nothing else tells the Paste button
that `isEmpty()` changed.

**What a copy takes.** The outermost selected nodes with everything under them, so a box brings its label and a
group its boxes. A page is never copied. A node that a copied node derives from comes along only when it is
hidden, since nothing could have selected it. A link is a node of its own: it is copied when it is selected, and
its boxes when they are. Cut is a copy and then Chapter 22's delete, as one "Cut" entry.

**What a paste makes.** A snapshot is data, so a paste builds every node again:

| Of the copy | In the paste |
|---|---|
| Ids | Each node gets a fresh one from `scene.mintId()`. A pasted label's id is not its box's id plus `-label`, so code finds a label as its box's child, as Stoat's list does. |
| `children` and `dependsOn` | Rewritten to the new ids, so a copied link follows the copies of the boxes copied with it. |
| Derive functions | Found again in the scene's registry by the key Chapter 25 saved, so a link pasted into another document computes its line there. |
| Parents | A node under a copied node stays under its copy. Each root of the copy goes into the group the canvas has entered. With none entered it goes on the page under its middle, so a box copied out of the lane is pasted onto the page, not back into the lane. |
| Position | Roots move 12 world units right and down, `DUPLICATE_OFFSET`. Pasting again pastes the last paste's copies, so a run of pastes steps on. A paste given a point puts the copy's top-left corner there. |

**What a paste leaves out.** A link copied without both its boxes has no copies to follow, and one that still
named the originals would follow them instead. The kit leaves such a node out, with the reason
`'dependency-not-copied'`, as Chapter 25's table said, and reports each `PasteOmission` to `onPasteOmitted`, and to
`onPaste` when the paste made something, with an empty list when it left out nothing. A paste that made some and
left some out reaches both, so Stoat's `reportEachPaste` reports it once, from `onPasteOmitted`, and takes from
`onPaste` only a paste that left nothing out. Stoat writes how many were left out to its status line, with each reason once, and a paste that left out nothing clears the line. The other reasons are a derive function this scene has not registered, and a
container that was itself left out.

**A copy goes to memory and to the system clipboard.** The hook keeps the copy, and that is what `clipboard.paste`
pastes: the Paste button. It also writes the copy with `navigator.clipboard.write`, as the JSON text
`{ "weaselClipboard": 1, "nodes": [...] }`. A clipboard entry holds one piece of content in several formats, its
**flavors**, and the kit writes the JSON as its own MIME type and again as `text/plain`, the one flavor a browser's
`paste` event is sure to expose. Cmd+V never runs `clipboard.paste`: the browser fires a `paste` event, which the
next section routes, and that is how a copy crosses to another tab. A browser that refuses the write costs only
that route. The kit writes no SVG: an app whose copies should paste into other programs adds an `image/svg+xml`
flavor through `produceFlavors`.
[Clipboard, duplicate, and delete](reference/06-editing/05-clipboard-duplicate-and-delete.md#the-wire-format) has
the format.

## Drop and paste are gestures

Chapter 12 listed `drop`, `paste`, and `carry` among the gesture kinds. Each has a spec a binding can name:

| Spec | Matches | Brings |
|---|---|---|
| `DropSpec`: `{ kind: 'drop', types? }` | Something dragged in from outside the page and let go on the canvas. | Items, and the world point under the drop. |
| `PasteSpec`: `{ kind: 'paste', types? }` | A system paste while this canvas holds the keys. | Items. No point and no modifiers, since the browser's event has neither. |
| `CarrySpec`: `{ kind: 'carry', types?, target? }` | A press carried in from elsewhere on the page. | A payload, `{ type, value }`, and the point under the pointer. |

`types` is a list of MIME globs such as `image/*`, and leaving it out matches anything. An **item** is a file or a
string with its MIME type, `{ kind: 'file', mime, file }` or `{ kind: 'string', mime, text }`, read out of the
browser's event before any binding runs.

The `ingest` preset binds the first two specs to one action, `ingest`: `ingest.drop` on
`{ kind: 'drop', mods: ANY_MODS }` and `ingest.paste` on `{ kind: 'paste', mods: ANY_MODS }`. `ANY_MODS` matters
because a spec that names no modifiers matches only input with none held, and on a Mac a drag with Option held is a
copy. Being bindings, they rank like any others (Chapter 13): a tool that binds a `drop` spec of its own takes
drops while it is active. The dispatcher feeds each from a different browser event:

- **A drag is claimed before it lands.** While a file hovers, the dispatcher asks which binding would win, from
  the item types alone, and consults that action's `enabled`. With a winner the canvas shows the copy cursor,
  wears the class `weasel-dropover`, which Stoat outlines, and draws the action's preview where the content would
  land. With none, the drag stays the page's. The drop reads its files, then dispatches a moment after the event.
- **A paste goes to the canvas holding the keys** (Chapter 15), and never when the focus is in a text field or in
  Chapter 26's text editor. The event's default is prevented only when a binding handled it.

`SceneCanvasApi.ingest(input, point?)` runs the same action from code, with files from a file picker or items
built by hand. [Content arriving](reference/05-input/20-content-arriving.md) has each path in.

## Content handlers

`ingest` makes no nodes itself. It builds an `IngestCtx`, which holds the arrival's point, the `insert` dep, the
scene, and the view's rectangle in world units, and hands the items to the canvas's content handlers. A
`ContentHandlerEntry` is an `id`, a `match` (a MIME glob, a list of them, or a predicate over an item), a
`priority`, and a `handle(items, ctx)` that gets only the items it matched. Handlers are asked in priority order,
highest first. `ingest`'s `enabled` refuses an arrival no handler would claim, which is what leaves an unwanted
drag to the page. These are the kit's:

| Handler | Priority | Claims | Makes |
|---|---|---|---|
| `kit:weasel-json` | -50 | The kit's clipboard MIME type, and `text/plain` holding that JSON. | The copied nodes, as one "Paste" batch through the canvas's adapter. |
| `kit:svg` | -90 | SVG files, and plain text that opens with `<svg`. | One image node per file, or the parsed nodes ("SVG in", below). |
| `kit:image` | -100 | Files whose MIME type starts `image/`. | One image node per file. |
| `text-tools:text` | -110 | `text/plain`. | One text node per string. It comes with Chapter 26's `text` preset. |

A handler reaches a canvas through a preset's `contentHandlers`, through `<SceneCanvas ingestion={{ handlers }}>`,
or page-wide through `registerContentHandler`. `ingestion` also holds settings for the kit's handlers, and Stoat
passes `clipboard.onPaste` and `clipboard.onOmitted`, so a paste from the system clipboard reports to the status line
too.

**An image node** is a `mark` whose data is `ImageNodeData`: `{ image: { src } }`. A painter built into core draws
any node holding `data.image.src`, so Stoat registers nothing, and a dropped image has painted since Chapter 17.
`src` is the file's bytes as a `data:` URI, so Stoat's saved file carries the pixels inline, a third larger than
the image file. An app with somewhere to upload passes `ingestion.resolveSrc`, which answers the URL to store.

**A handler of your own** claims a MIME type nothing else uses. Stoat's turns a stencil's id into a box:

```ts
--8<-- "stoat/src/steps/27-clipboard/stencilHandler.ts:stencil-handler"
```

`ctx.insert` is the canvas's `insert` dep, which in Stoat is Chapter 17's: it makes the box with its label, as one
"Draw box" entry. The palette reaches this handler on a click, by calling
`canvas.ingest([{ kind: 'string', mime: STENCIL_TYPE, text: stencil.id }])`. A handler never learns which path its
items took. Do not claim `text/plain` by glob: a handler at the default priority, 0, is asked before all of the
kit's, so it would take the text of every copy ahead of `kit:weasel-json`.

## Placement

A handler picks a rectangle, and the kit's all pick it with `arrivalBounds(ctx, size, index)`: centered on the
arrival's point, or on the middle of the view when it has none, as a paste and a bare `ingest()` have none. The
`index`-th item of one arrival is stepped 24 CSS pixels down and right of the first, so several dropped files fan
out. An image keeps its own size unless that is over 90% of the view, and is never enlarged.

The `insert` dep then picks a parent with Chapter 23's `insertSite`. The kit's dep, which makes a picture, asks
for the group the canvas has entered, else the page under the rectangle's top-left corner, else the top of the
tree. Stoat's dep, which makes a stencil's box, asks for the group the canvas has entered, if that takes one, else
the page under the box's middle, else the top of the tree on the boxes layer.

Copied nodes are placed by the paste, not by `arrivalBounds`. A drop of copied nodes puts the copy's top-left
corner at the drop. A paste event has no point, so it lands by the offset and steps on with each Cmd+V.
`clipboard.paste` lands at its `world` param when run with one, else by the offset: `useStoatClipboard` passes
`getDropPoint: () => null`, so a pointer left over a canvas plays no part. The Paste button always gets the
offset. Each pasted root
then goes into the entered group, or with none entered onto the page under its middle
([Pages](reference/03-the-scene/10-pages.md#followers-and-the-pasteboard)).

**The lane.** A stencil let go over the lane lands on the page, on top of the lane, as a box drawn there has since
Chapter 23, and a drag from there drops it into a slot. Stoat passes `insertSite` the container the canvas has
entered as `into`, with the `canDropInto` dep to ask, and the point only picks a page, never a container on it. A
lane that has not been entered is not asked, so a stencil let go over it lands on the page under its middle.

## Carry

A **carry** is a press that begins on the page around a canvas and ends over one: how a palette item is dragged
in. It is not the browser's drag and drop. There is no `DataTransfer` and no drag image, and the canvas hears it as
a gesture, so what it drops is an action with a preview and an undo entry like any other. The source starts one
from its own `pointerdown`:

```tsx
--8<-- "stoat/src/steps/27-clipboard/StencilPalette.tsx:press"
```

`startCarry(origin, down, payload, callbacks, options)` captures the pointer to `origin`, so nothing the pointer
crosses sees a press of its own; with a `slop`, it captures once the pointer has moved that far, leaving a press
short of it the click it is. The payload is a `type`, which a `CarrySpec`'s `types` filter, and a `value`,
here the stencil's id. Each canvas's dispatcher is a **carry surface**, and the innermost one under the pointer
that nothing covers hears the carry come over, move, drop, or leave. `slop` is how far the pointer travels before
any surface hears of it: a release short of that is a click, and the capture waits as long, so a release short of
it outside the button clicks nothing, as a plain button's would. Exactly one of `onEnd` and `onCancel` fires.

**The ghost is the source's.** A carry draws nothing. `onMove` reports every move, and the palette renders the
kit's `DragGhost` (`@weasel-js/ui/components/DragGhost`) at the pointer: a portal that positions itself from the
client point it is given and takes no pointer events, so the canvas under it still counts as uncovered. The
palette keeps one ghost per pointer, so two fingers carrying at once each move their own, and a carry ending drops
only its own. **Each press is settled once, by its own carry.** `onEnd` adds a box only for a press that never
passed the slop and was let go inside the button it began on, a hit test on the release's point. The click the browser raises after a release is left alone: `onClick`
adds only for a click no pointer made (`event.detail === 0`), as Enter, Space, and assistive tech send. So a carry
that moved, one canceled by Escape or by the window losing focus, and a press let go just off the button add
nothing, with no click to swallow and no listener left waiting for one, and one finger's carry cannot eat another
finger's tap.

**The drop target is the canvas's.** The receiving side is an action bound to the carry:

```ts
--8<-- "stoat/src/steps/27-clipboard/stencilDrop.ts:drop-stencil-action"
```

It is an ongoing action, Chapter 14's kind. It starts when the carry comes over the canvas, with the payload as
`ctx.carry`, and hears each move. It ends with `'commit'` on a release, and with `'cancel'` when the carry leaves
or is canceled. Its `overlay` is the drop target: an `insertPreview` is the outline a box being drawn shows, here
centered on the pointer. Where the release would write nothing, because the boxes layer is locked, the preview
says so: `stoat.boxLanding`, a dep Stoat's box insert publishes from the very test its commit makes, answers `true`
or a reason, and the overlay is then the outline as a `refused` polyline and a `reason` at the pointer, as the kit's
move draws a container it may not enter. A spot the landing takes is asked of the `insert` dep's `peek` too, with
what the release would commit, and where that answers `null` no target is drawn. Both are asked at every draw, so
locking the layer mid-carry shows at once.
An immediate action bound to the same spec would run once, on the release, with no preview. [Content arriving](reference/05-input/20-content-arriving.md#carry) lists the kit's own carry sources,
the tool palette among them.

## SVG in

`@weasel-js/svg` reads SVG in steps, each usable alone. Stoat calls none of them: its list and inspector know
boxes, not paths, so a dropped SVG stays one picture.

| Step | Makes |
|---|---|
| `parseSvg(text)` | A `ParseResult`: a tree of `SvgNode`s that mirrors the file's elements but holds the kit's own paths and paints, with `warnings`, the `viewBox`, and the size. It never throws: text it cannot read comes back with `error` set. |
| `svgNodesToKitDrafts(result, nextId)` | A flat list of drafts, parents before children: a group for each `<g>`, and a mark for each leaf with data the kit's painters draw. Poses are world boxes, and ids come from `nextId`. |
| `addSvgDrafts(scene, drafts, { layer })` | The nodes, each root on its page. Call it inside a batch of your own, so the import is one undo entry under your label. |

On a canvas, `kit:svg` runs all of it for a dropped or pasted file when the app passes
`<SceneCanvas ingestion={{ svg: { unpack: unpackSvgFiles } }}>`: one "Insert SVG" entry, fitted to 90% of the view
and never enlarged. Without `unpack` the file becomes one image node holding the SVG as a `data:` URI.

**What does not survive.** Every shape arrives as a path, a `<rect>` and a `<circle>` included, and `<use>`
arrives expanded, so nothing remembers it was an instance. A group keeps no transform and no opacity: its
transform is baked into what it holds, and its opacity multiplied into its leaves' paints. A clip made of several
shapes parses as no clip. `preserveAspectRatio` is read as `none`, so a letterboxed image imports stretched. A
paint server the parser does not know takes its fallback color. Hidden elements are dropped unless `keepHidden`
is passed, and a stylesheet's `@import` is never fetched. Each unsupported element adds a line to `warnings`, the
list to show after an import. [SVG](reference/09-data-in-and-out/03-svg.md#fidelity) has the full tables.

## The example

`clipboard.ts`, `stencils.ts`, `stencilHandler.ts`, `stencilDrop.ts`, and `StencilPalette.tsx` are new. Stoat's
preset gains the palette's ways in, which puts them on every canvas the preset is on, the overview included:

```ts
--8<-- "stoat/src/steps/27-clipboard/preset.ts:actions"
```

Both end in `insertStencil` in `stencils.ts`, which calls the canvas's `insert` dep, the one way Stoat has made a
box since Chapter 17, so a stencil's box is the same box whichever way it came. A stencil's colors ride in the
insert's `style`, which `BoxInsert.tsx` has read ahead of the preferences' colors since Chapter 20. A box drawn with the tool
carries none, so it is painted as before. The palette is a `Bar` of the kit's `Button`s, each with its stencil's
picture in its icon slot, and it uses nothing of the canvas but `ingest`, so it could sit anywhere on the page.
`Stoat.tsx` calls `useStoatClipboard`, adds Cut, Copy, and Paste to the toolbar, mounts the palette, and passes
both canvases `ingestion`. `model.ts` adds `PictureData` to the node types, `SelectionList.tsx` gives a picture a
"Picture" row, and `Stoat.css` styles the palette and the drop outline. `file.ts` did not change: a picture's
`data:` URI, a pasted node, and a stencil's box are plain data.

## Testing the step

```tsx
--8<-- "stoat/src/steps/27-clipboard/Stoat.browser.test.tsx"
```

The first test pins the route through memory: Copy and Paste refuse until there is something to act on, a copy adds
no history entry, a paste adds one, and the saved file holds a second Start 12 units from the first with a label of
its own. The second enters the group and checks that the Paste button lands its copy there. The third pins the
route through the system clipboard without touching the real one, which every test on the machine shares: it keeps
what the copy would have written, mounts a second Stoat, and dispatches a `paste` event holding that text. The
fourth copies a link alone and checks that the paste makes nothing and says why, then copies it with its boxes and
checks that the pasted link names the copies. The fifth drops a PNG it drew itself, and checks the node's page, its
pose, and that Open brings it back from the file. The sixth clicks one stencil and carries another, and checks
where each box landed and in which fill. The last carries a stencil over the canvas and lets go outside it. They
run in a real browser because a drop needs a real `DataTransfer` and a decoded image, and a carry finds the canvas
with the page's own hit test.
