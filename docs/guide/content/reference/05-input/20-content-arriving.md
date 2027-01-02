---
packages: [core, routing, gestures, editing]
---

# 5.20 Content arriving

**Content arriving** is everything that reaches a canvas from outside it: a file or a string dropped from the
OS, the system clipboard pasted, files picked from the browser's file picker, and a **carry**, a press begun on
page chrome (a palette button, a list row) and released over a canvas. Drop, paste, and carry are gestures
([§5.1](01-gestures.md)); what happens to a drop or a paste is the `ingest` action's work. The action turns
the arrival into `IngestItem`s and hands them to **content handlers**, entries that each claim some items by
MIME and insert nodes for them. A carry has no handlers: an action bound to it reads its payload directly.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/gestures` | `DropSpec`, `PasteSpec`, `CarrySpec`, `IngestItem`, and the MIME matchers `mimeMatchesGlob`, `matchIngestTypes`, and `UNKNOWN_MIME`. | No. |
| `@weasel-js/routing` | Item materialization (`itemsFromDataTransfer`, `itemsFromClipboardData`, `itemsFromFiles`, `itemTypesFromDataTransfer`, `pendingKindOf`), `INGEST_STRING_MIMES`, `admitIngestMime`, and `startCarry` with its types, `CarryOptions` among them. | React is an optional peer; none of these needs it. |
| `@weasel-js/core` | The handler registry (`registerContentHandler`, `contentHandlerRegistry`), the pipeline (`runIngest`, `handlersFor`, `couldClaim`), `arrivalBounds`, `openFilePicker`, `<SceneCanvas ingestion>`, `SceneCanvasApi.ingest`, the dep and param types (`IngestionDep`, `IngestCtx`, `IngestParams`, `ClipboardIngestCtx`, `SvgIngestOptions`, `SvgUnpacker`, `Carried`), and, re-exported, the three specs, `IngestItem`, and `startCarry` with `Carry`, `CarryCallbacks`, `CarryPayload`, `CarryPointer`, and `CarryStage`. | A required peer. The registry and the pipeline need none; `<SceneCanvas>` does. |
| `@weasel-js/editing` | `ingestAction` and `KIT_CONTENT_HANDLERS`. | A required peer. |
| `@weasel-js/editing/presets` | `ingest`, the preset that brings both. | A required peer. |

Gesture kinds and their routes are [§5.1](01-gestures.md#kinds); how a spec matches an event,
[§5.2](02-recognizing-and-matching.md); actions, `Action.enabled`, `Action.preview`, and `InvocationCtx.carry`,
[§5.3](03-actions.md); the dispatcher's `ingest` and `carry` channels, [§5.6](06-the-dispatcher.md#channels);
ongoing actions, [§5.7](07-ongoing-actions.md); presets, [§5.14](14-presets.md); modes,
[§5.19](19-modes-and-capabilities.md). The ops a handler commits are [§3.12](../03-the-scene/12-changing-a-scene.md);
the visible world rect placement reads is the view's, [§4.7](../04-drawing/07-the-view.md). Copying nodes and the
wire format the weasel-JSON handler reads are [§6.5](../06-editing/05-clipboard-duplicate-and-delete.md);
parsing SVG into nodes is [§9.3](../09-data-in-and-out/03-svg.md); the plain-text handler belongs to
[§6.10](../06-editing/10-text-on-a-canvas.md).

## The paths in

| Path | Gesture or call | Items made by | Point |
|---|---|---|---|
| OS drop | `drop` on the canvas element | The dispatcher, synchronously, during the `drop` event | The world point under the drop |
| Paste | `paste` on the window, taken by the dispatcher holding the keys | `itemsFromClipboardData`, synchronously | None |
| File picker or code | `SceneCanvasApi.ingest(input, point?)` | `itemsFromFiles` for each `File`; an `IngestItem` passes as is | `point`, in world units, or none |
| Carry | `carry` over the canvas, from `startCarry` | No items: the payload rides as `{ type, value }` | The world point under the pointer |

Drop, paste, and `ingest()` meet in the `ingest` action, which builds an `IngestCtx` and calls `runIngest`. A
handler never learns which path its items took.

## The gestures

| Spec | Fields | Matches |
|---|---|---|
| `DropSpec` | `kind: 'drop'`, `types?: string[]`, `mods?`, `phase?` | An OS drag dropped on the surface, when any item's MIME matches any glob in `types`. |
| `PasteSpec` | `kind: 'paste'`, `types?: string[]`, `mods?`, `phase?` | A system-clipboard paste, by the same rule. |
| `CarrySpec` | `kind: 'carry'`, `types?: string[]`, `target?: TargetSpec`, `mods?`, `phase?` | A carry over the surface whose payload `type` matches a glob, and, with `target`, whose point is over that target. |

Omitted or empty `types` matches anything. The matchers, shared by bindings and by content handlers so the two
never disagree on what a glob means:

| Name | Signature | Rule |
|---|---|---|
| `mimeMatchesGlob(mime, glob)` | `(string, string) => boolean` | Case-insensitive. `'*'` and `'*/*'` match all; `'type/*'` matches by prefix; any other glob matches the whole MIME or the MIME without its parameters (`text/plain;charset=utf-8` matches `text/plain`). |
| `matchIngestTypes(items, types)` | `(readonly { mime }[], string[] | undefined) => boolean` | True when `types` is omitted or empty, or any item's MIME is `UNKNOWN_MIME` or matches any glob. |
| `UNKNOWN_MIME` | `'*/*'` | The MIME of a file hovering in an OS drag that the browser has not named yet. It passes every glob. |

- **A paste carries no modifiers and no point.** The browser's `ClipboardEvent` has neither, so the event's
  modifier flags are all false. `PasteSpec.mods` can require none: each modifier is `false` or `'optional'`.
- **Bind with `ANY_MODS`.** A spec with no `mods` matches only unmodified input, which would refuse a macOS
  Option-drag drop. The kit's `ingest` bindings declare every modifier optional.
- **A carry matches on `'enter'` and `'drop'`.** A `'leave'` never matches a spec; it belongs to the handle in
  flight. A `'move'` matches only a spec with a `target`, so an ongoing action bound with a target starts on the
  first step over it.

### What the dispatcher does with them

These are the dispatcher's `ingest` and `carry` channels (`DispatcherChannels.ingest` and `.carry`, each
`true` by default; [§5.6](06-the-dispatcher.md#channels)). `ingest` off leaves the element no drop target and
handles no paste of its own; `carry` off makes it no carry surface.

- **A drag is claimed on its types alone**, and only when it carries an item the kit reads. On each `dragenter`
  and `dragover` the channel builds a `drop` event from `itemTypesFromDataTransfer` and asks the dispatcher which
  binding would win (`resolveOnly`), with the action's `enabled` consulted. With no winner the drag stays the page's: no copy cursor, and no `drop` to
  swallow. With one, it calls `preventDefault`, sets `dropEffect` to `'copy'`, puts the class
  `weasel-dropover` on the element, and shows the winner's `Action.preview`.
- **A drop is read and dispatched inside the `drop` event.** The channel captures the files and string flavors
  synchronously, by the rules of `itemsFromDataTransfer`, and dispatches in the view the drop landed in before
  the event returns. A drop with no items, or one no binding takes, runs nothing.
- **A paste goes to the dispatcher holding the keys**, and only when it is not already default-prevented, not
  typed into an editable field, and not inside a modal over the canvas. The channel calls `preventDefault` only
  when a binding handled it, so an unwanted paste stays the page's.
- **A carry is pinned to the view it entered.** Its moves and release go to that view's dispatcher, unless
  nothing has taken it yet, in which case each move routes afresh.

## Items

```ts
type IngestItem =
  | { kind: 'file'; mime: string; file: File }
  | { kind: 'string'; mime: string; text: string };

/** What a drag still in flight says of one. */
type PendingIngestItem = { kind?: undefined; pending: 'file' | 'string'; mime: string };

type CarriedItem = IngestItem | PendingIngestItem;
```

An `IngestItem` is fully owned: string contents are read before dispatch, so it is safe past the DOM event. A run
and a content handler get only these. `Action.enabled` and `Action.preview` are also asked about a drag still in
flight, so they read `CarriedItem`s: check `kind` before reading `file` or `text`.

| Name | Signature | Rule |
|---|---|---|
| `itemsFromDataTransfer(dt)` | `(DataTransfer) => Promise<IngestItem[]>` | A drop's items. Call it synchronously inside the `drop` handler: it reads string flavors with `getData` while the transfer is live. Files come first, in source order, then strings. Reads `dt.files` when `items` lists no file. |
| `itemsFromClipboardData(cd)` | `(DataTransfer) => IngestItem[]` | A paste's items, synchronously: files, then string flavors in `INGEST_STRING_MIMES` order, then admitted ones in admission order. A listed flavor is kept even when its text is empty. |
| `itemsFromFiles(files)` | `(File[]) => IngestItem[]` | `File`s as items, with MIMEs normalized as above. |
| `itemTypesFromDataTransfer(dt)` | `(DataTransfer) => readonly PendingIngestItem[]` | A drag still in flight: one item per flavor, with a MIME and whether it is a file or a string. |
| `pendingKindOf(item)` | `(CarriedItem) => 'file' | 'string' | undefined` | Which kind a pending item is; `undefined` for a materialized one, which has `kind`. |
| `INGEST_STRING_MIMES` | `ReadonlySet<string>` | `text/plain`, `text/html`, `text/uri-list`: the string flavors always kept. |
| `admitIngestMime(mime)` | `(string) => () => void` | Keep string flavors of `mime` too, until the returned release runs. Counted: the flavor stays while any admission is unreleased. |

- **MIMEs are normalized** to bare lowercase `type/subtype`; parameters are stripped, and an empty type becomes
  `application/octet-stream`.
- **Other string flavors are dropped** at materialization, except an exact MIME a live content handler names in
  its `match` or `types` (a glob names none, and `application/octet-stream` is never admitted). Core admits
  these itself, for the registry's handlers while registered and for a canvas's own while it is mounted. That is
  how a drag from the app's own UI can carry its payload under a type of its own.
- **An unnamed file is `UNKNOWN_MIME` while it hovers.** Firefox reports `application/x-moz-file` and other
  engines only a `Files` type; at the drop the file's own type is used.

## Content handlers

A `ContentHandlerEntry`:

| Field | Type | Default | Rule |
|---|---|---|---|
| `id` | `string` | required | Unique among registered handlers. The kit's start `kit:`. |
| `match` | `string | string[] | ((item: IngestItem, ctx?: IngestCtx) => boolean)` | required | MIME globs without parameters, or a predicate, handed the arrival's `ctx` during landing and materialized preflight when available. A predicate that throws counts as no match, with a `console.warn`. |
| `types` | `readonly string[]` | none | For a predicate `match`: the globs it could say yes to, asked of a drag in flight. |
| `priority` | `number` | `0` | Higher runs first. |
| `handle` | `(items: IngestItem[], ctx: IngestCtx) => void | Promise<void>` | required | Inserts what it claimed. |

| Name | Signature | Rule |
|---|---|---|
| `registerContentHandler(entry, options?)` | `(ContentHandlerEntry, { replace?: boolean }) => () => void` | For every canvas on the page. Returns a disposer. The same entry twice is two registrations, held until both disposers run. A different entry under a live `id` throws `ExtensionConflictError` unless `replace` is set; the displaced entry's disposers then do nothing. |
| `contentHandlerRegistry` | `Reflection<ContentHandlerEntry>` | Lists and watches the registered handlers ([§2.3](../02-foundations/03-registries.md)). |
| `handlersFor(own)` | `(readonly ContentHandlerEntry[] | undefined) => ContentHandlerEntry[]` | `own` and then the registry's, sorted by priority. The sort is stable, so at equal priority a canvas's own run first. |
| `runIngest(items, ctx, opts?)` | `(readonly IngestItem[], IngestCtx, { handlers? }) => Promise<void>` | Routes one arrival. With `handlers`, those in place of the registry. |
| `couldClaim(items, handlers?)` | `(readonly CarriedItem[], readonly ContentHandlerEntry[]) => boolean` | Whether some handler could take one of `items`. `handlers` defaults to the registry's. |

### `runIngest`

- **The first matching handler takes every item it matches**; the rest go on down the list. An item is consumed
  at match time, so a handler that then declines inside `handle` does not pass it on.
- **Handlers run as microtasks in priority order**, and their async work overlaps. A higher-priority handler's
  `handle` runs up to its first `await` before a lower one starts; that is what lets one handler leave a flag on
  the shared `ctx` for the next (`consumedWeaselPayload`), as long as the writer writes before awaiting and the
  reader reads before awaiting.
- **A handler that throws or rejects** is logged with `console.warn` and does not stop the others.
- **An item no handler matches** is dropped, with a debug-gated warning. The promise resolves when every handler
  has settled.

### `couldClaim`

An item with contents is put to each handler's `match`. A pending item, from a drag in flight, is answered from
the globs and from a predicate handler's `types`. It is never refused when its MIME is `UNKNOWN_MIME`, nor while
any predicate handler declares no `types`: that handler might take anything.

### `IngestCtx`

| Field | Type | Rule |
|---|---|---|
| `point` | `{ x, y } | null` | The world arrival point; `null` for a paste or a point-less `ingest()`. |
| `items` | `readonly IngestItem[]` | Every item the arrival carried, other handlers' included. Absent reads as the handler's own. |
| `claimed` | `readonly IngestItem[]` | The items some handler took, set by `runIngest` before any handler runs. Absent reads as `items`. |
| `viewportWorldRect()` | `() => Rect` | The visible canvas area in world units. |
| `worldPerPx()` | `() => { x, y }` | World distance per CSS px along each screen axis, signed so positive runs right and down. Absent reads as `{ x: 1, y: 1 }`. |
| `insert` | `InsertDep` | The canonical way to make a node: `insert.commit(bounds, { kind, ... })`. |
| `snap` | `SnapDep` | The canvas's snap dep, for placing as a gesture would. Its points are world on a 2D canvas, screen in a 3D host. |
| `applyOps(ops, label?)` | `(Op[], string) => void` | Commits ops; the label defaults to `'Ingest'`. |
| `scene` | `Scene<unknown, string, unknown>` | The scene. |
| `operands` | `OperandsDep` | What the ingest acts on; a handler hands what it placed back here. |
| `resolveSrc` | `(file: File) => Promise<string>` | From `ingestion.resolveSrc`. |
| `svg` | `SvgIngestOptions` | From `ingestion.svg`. |
| `clipboard` | `ClipboardIngestCtx` | The paste seam; absent when disabled or the adapter has no `commitPaste`. |
| `consumedWeaselPayload` | `boolean` | Set by the weasel-JSON handler when it takes a copy in this arrival. |
| `deps` | `ActionDeps` | Every dep, for a handler that needs more. |

`resolveSrc`, `svg`, and `clipboard` are read from the `ingestion` dep once per arrival, so one multi-file drop
resolves through one resolver.

## On a canvas { .react }

`<SceneCanvas ingestion>` takes a `SceneCanvasIngestion`. Memoize `handlers` and `clipboard.reviver`; inline
literals rebuild them every render.

| Field | Type | Default | Rule |
|---|---|---|---|
| `handlers` | `ContentHandlerEntry[]` | none | Handlers for this canvas alone. |
| `kitHandlers` | `KitHandlersOption` | `true` | `true` keeps every `kit:` handler a preset brought, `false` none, `{ omit: ['kit:image'] }` all but those named. Only `kit:` ids can be omitted; a dev build warns once for an `omit` id that names none. |
| `resolveSrc` | `(file: File) => Promise<string>` | `data:` URI | Replaces the image handler's embed, for an upload that returns a URL. |
| `svg` | `SvgIngestOptions` | none | `{ unpack }` parses SVG files into nodes instead of one image node each. Pass `unpackSvgFiles` from `@weasel-js/svg`. |
| `clipboard.reviver` | `(key, value) => unknown` | none | JSON reviver for values the copying side encoded. |
| `clipboard.enabled` | `boolean` | `true` | `false` removes the paste seam. The weasel-JSON handler still consumes the raw JSON flavors and declines them, rather than letting them fall through; an SVG carrying a copy goes to `kit:svg` as a picture. |
| `clipboard.onOmitted` | `(omitted: PasteOmission[]) => void` | none | Told which copied nodes a paste left out and why. Not called when it left out none. |
| `clipboard.onPaste` | `(newIds: NodeId[], omitted: PasteOmission[]) => void` | none | Told after a paste what it made and what it left out, an empty list when that is nothing. Not called for a paste that made nothing. |

An arrival on a canvas routes through three lists, merged and sorted by priority with `handlersFor`: the
canvas's own `ingestion.handlers`, the `contentHandlers` its presets bring less those `kitHandlers` turns off,
and the page-wide registry. The first two belong to that canvas, so turning a kit handler off on one canvas
leaves the others alone. The `ingestion` dep (`IngestionDep`) carries the first two as `handlers`, beside
`viewportWorldRect`, `worldPerPx`, `resolveSrc`, `svg`, and `clipboard`. Each is a live accessor; a view of the
canvas overlays the dep with its own rect and scale, so a paste routed to a view places in that view.

`SceneCanvasApi.ingest(input, point?)` takes `File[]` or `IngestItem[]` and an optional world point, and
triggers the canvas's `ingest` action so its deps resolve as on the dispatcher path. It returns `false`, doing
nothing, when `input` is empty, when called before the action registry mounted (call it from an effect or a
handler), or when the canvas has no `ingest` action; otherwise it returns whether the action ran.

## The `ingest` action

`ingestAction` (`id: 'ingest'`, label "Insert external content") is immediate, with two default bindings:
`ingest.drop` on `{ kind: 'drop', mods: ANY_MODS }` and `ingest.paste` on `{ kind: 'paste', mods: ANY_MODS }`.
It requires `insert`, `ingestion`, `snap`, `previewPaths`, and the deps `moveNodes` reads.

- **`run`** reads `params.items` (`IngestParams`: `{ items?, world? }`), builds an `IngestCtx` with
  `point: params.world ?? null`, and calls `runIngest` through the canvas's handlers. It does nothing without
  items or without `ingestion`, `insert`, `scene`, and `operands`. It does not wait for the handlers.
- **`enabled`** refuses (`NotApplicable`) an event whose items no handler could claim (`couldClaim`), so the
  dispatcher passes such a drag or paste on. A trigger, which carries nothing, is taken.
- **`preview`** draws a ghost while an OS drag hovers, through the `previewPaths` dep: one square per file some
  handler could claim, a sixth of the viewport's shorter side, or, with no claimable file, one box twice as wide
  and a quarter as tall for the strings. Each is placed as `arrivalBounds` would place it.
- **No `eligible` rule.** Arrival works in every mode; pastes typed into a field never reach it.

The `ingest` preset (`@weasel-js/editing/presets`) brings `ingestAction`, `KIT_CONTENT_HANDLERS` as its
`contentHandlers`, and the `insert` preset. A canvas with the `clipboard` preset and without `ingest` answers
Cmd/Ctrl+V with `clipboard.pasteEvent` instead, bound to `paste` with `types: ['text/plain']`, which routes
through the weasel-JSON handler alone. With both presets, `ingest` answers alone
([§5.14](14-presets.md)).

An app binding its own `drop` or `paste` spec on a tool intercepts arrivals while that tool is active, since
active scope beats ambient ([§5.6](06-the-dispatcher.md#precedence)).

### The kit's handlers

| Handler | Priority | Claims | Makes |
|---|---|---|---|
| `kit:weasel-json` | -50 | Strings of `application/x-weasel-clipboard+json` (and its `web ` spelling); `text/plain` that is that wire format; and, on a canvas that can paste, an SVG string (`image/svg+xml`, its `web ` spelling, or `text/plain`) carrying it in `<metadata>`. | The copied nodes, pasted through the canvas adapter's `commitPaste` as one `'Paste'` batch, and made the operands. |
| `kit:svg` | -90 | SVG files by MIME, or by `.svg` name when the type was empty; strings of `image/svg+xml` (and its `web ` spelling); `text/plain` whose text opens with `<svg` (after an XML declaration, comments, or a doctype). | One image node per file, or one for the arrival's strings, with the SVG as a `data:image/svg+xml` URI, or, with `ingestion.svg.unpack`, the parsed nodes. |
| `kit:image` | -100 | Files whose MIME starts `image/`. | One image node per file, `src` from `resolveSrc` or a `data:` URI. |
| `text-tools:text` | -110 | `text/plain` strings. Brought by `@weasel-js/text-tools`' `text` preset, not by `ingest`. | One text node per non-blank string, sized to its laid-out text. |

`KIT_CONTENT_HANDLERS` lists the first three. A consumer handler at the default priority, 0, runs before all
of them.

- **The weasel-JSON handler owns a copy even when it cannot paste it.** Without `ctx.clipboard`, or with a payload
  that fails to parse, it declines with a debug warning; its items were consumed at match time. The exception is an
  SVG carrying a copy, which it does not match on a canvas that cannot paste. When the canvas can paste, it sets
  `consumedWeaselPayload` before any `await`, and `kit:svg` then declines the same copy's SVG flavor so it is not
  pasted twice.
- **Strings beside a file describe the file.** `text-tools:text` skips its string items when the arrival carries
  any file, and `kit:svg` when some handler took one.
- **A file that fails to measure or resolve is skipped** with a `console.warn`; the rest of the arrival goes on.
  The image handler measures with `createImageBitmap`; the SVG handler with an `Image` element, falling back to
  300 × 150 when the SVG has no intrinsic size.

## Placement

`arrivalBounds(ctx, size, index)` is where the kit's handlers put content of `size`:

```ts
arrivalBounds(ctx: Pick<IngestCtx, 'point' | 'viewportWorldRect' | 'worldPerPx'>,
              size: { width: number; height: number }, index: number): Rect
```

It centers on `ctx.point`, or on the visible viewport when the point is `null`, and steps the `index`-th item of
one arrival 24 CSS px down and right on screen of the first, at any zoom and on a flipped axis. Without
`worldPerPx` a CSS px is one world unit.

- **An image is fitted to the view**: scaled by `min(1, 0.9 × view width / width, 0.9 × view height / height)`,
  so it never exceeds 90% of the visible area and is never enlarged.
- **A file keeps its place among every file the arrival carried**, so files that different handlers took do not
  stack, and the drag's ghost shows the same places. A file the arrival did not carry, such as pasted SVG text
  made into one, takes the next place after them.
- **Pasted nodes land differently.** A drop of copied nodes lands at its point. A paste steps on from the last
  paste of the same copy into the same document, by Cmd+V or `useClipboardOps`, through any adapter answering the
  same `pasteRunOwner`.

## Carry

A carry is the in-app sibling of an OS drag: a press on one element carried over another, with no
`DataTransfer`. Every dispatcher with its `carry` channel on registers its element as a carry surface.

```ts
startCarry(origin: Element, down: PointerEvent | React.PointerEvent, payload: CarryPayload,
           cb?: CarryCallbacks, opts?: CarryOptions): Carry
```

| Name | Shape | Rule |
|---|---|---|
| `CarryPayload` | `{ type: string; value: unknown }` | `type` is what a `carry` spec's globs filter; an action reads both as `InvocationCtx.carry`. |
| `CarryCallbacks.onMove` | `(e: PointerEvent) => void` | Every move of the carrying pointer. |
| `CarryCallbacks.onEnd` | `(result: { taken: boolean; event: PointerEvent }) => void` | The release. `taken` is whether a binding on the surface under it took the carry. Fires even when a surface throws. |
| `CarryCallbacks.onCancel` | `(reason) => void` | The carry ended without a release. Exactly one of `onEnd` and `onCancel` fires. |
| `CarryOptions.slop` | `number`, CSS px; default `0` | How far the pointer moves before any surface hears the carry. A release short of it is a click: it drops nothing and ends with `taken: false`. |
| `Carry` | `{ pointerId, active, cancel() }` | `cancel()` ends it as a cancel; idempotent. |
| `CarryStage` | `'enter' | 'move' | 'drop' | 'leave'` | What the carry did on one surface. A `'drop'` closes it there whether or not the surface took it; no `'leave'` follows. |
| `CarryPointer` | `{ clientX, clientY, altKey, ctrlKey, metaKey, shiftKey }` | What a surface reads off each step. |

- **The press is captured to `origin`**, as any drag is, so nothing the pointer crosses sees a press of its own.
- **The surface is the innermost one under the pointer** that nothing else on the page covers, in `origin`'s
  document only.
- **The carry ends on release, cancel, loss of window focus, or a release the document never saw**; the last
  is a cancel, so it drops nowhere.
- **An ongoing action** bound to a `carry` spec starts when the carry comes over the surface (or reaches its
  `target`), updates on moves, commits on release, and cancels when the carry leaves or is canceled. **An
  immediate action** fires once, on the release ([§5.7](07-ongoing-actions.md)). `Action.enabled` sees the
  payload as `carried.carry`, with `carried.items` empty.

The kit's carry sources:

| Source | Payload `type` | Received by |
|---|---|---|
| `ToolPalette`'s `carryTool(tool)`, `carriesTool(tool)` and `carryGhost(tool)` ([§11.1](../11-app-chrome/01-the-ui-kit.md)) | Whatever `carryTool` returns, asked once at the press; `null` leaves that press a click. `carriesTool`, asked while rendering, says which buttons are carry sources; the rest stay plain. | The app's own `carry` binding. The slop is the `gestures.dragPx` setting: a shorter press picks the tool, a longer one carries and picks nothing. |
| `dragItemProps(item, cb?)` and `startItemDrag(down, item, cb?)` in `@weasel-js/diagram` ([§10.3](../10-other-spaces/03-diagrams.md)) | `DIAGRAM_ITEM_CARRY` | `createItemDropAction`, an ongoing action that outlines the target and reports the drop to the host; nothing is written to the scene. |
| labkit's palette drag ([§13.2](../13-app-frames/02-labs.md)) | its own palette type | An ongoing action of its own. |

## The file picker

```ts
openFilePicker(opts?: { accept?: string; multiple?: boolean }): Promise<File[]>
```

Shows the browser's file picker and resolves with the files chosen, or `[]` when the user cancels. `accept` is
the `<input accept>` filter (`'image/*'`, `'.csv,text/csv'`); `multiple` defaults to `false`. Call it from a
user gesture such as a click handler: browsers block a programmatic `click()` otherwise. In a browser that does
not fire `cancel`, a canceled picker leaves its hidden input in the page until it unloads. Hand the result to
`SceneCanvasApi.ingest`:

```ts
const files = await openFilePicker({ accept: 'image/*', multiple: true });
canvasRef.current?.ingest(files);
```

## Read from

`packages/core/src/domains/ingestion/`: `README.md`, `contentHandlers.ts`, `placement.ts`, `openFilePicker.ts`,
`useCanvasIngestion.ts`, and `index.ts`; `packages/core/src/canvas/SceneCanvas/ingestionProps.ts` and
`features.ts`; `packages/core/src/canvas/extension/canvasExtension.ts`; `packages/core/src/canvas/deps/ingestion.ts`;
`packages/core/src/canvas/viewWiring/useViewOwnDeps.ts`; `packages/core/src/interactions/actions/depTypes/ingestionDeps.ts` and
`actionParamSchema.ts`; `packages/core/src/barrel/canvas.ts`, `editingSeams.ts`, `routing.ts`, and
`interactions.ts`; `packages/gestures/src/ui/spec.ts`, `match.ts`, `ingestTypes.ts`, and `inputEvent.ts`;
`packages/routing/src/ingestion/ingestItems.ts`; `packages/routing/src/interactions/carry/carry.ts` and
`index.ts`; `packages/routing/src/interactions/dispatcher/channels/carry.ts`, `ingest.ts`, `paste.ts`, and
`dropPreview.ts`; `packages/routing/src/interactions/dispatcher/surface/inputFacts.ts` and
`gestureDispatcherOptions.ts`; `packages/editing/src/ingest/kitHandlers.ts`, `imageHandler.ts`,
`svgHandler.ts`, `weaselJsonHandler.ts`, and `ghost.ts`; `packages/editing/src/actions/edit/ingest.ts`;
`packages/editing/src/actions/clipboard/action.ts`; `packages/editing/src/presets/ingest.ts` and `edit.ts`;
`packages/text-tools/src/ingest/textHandler.ts`; `packages/diagram/diagram/src/itemDrop.ts`;
`packages/ui/src/components/ToolPalette/ToolPalette.tsx` and `useToolCarry.tsx`;
`packages/labkit/src/dragdrop/DragDropRuntime.tsx` (2026-12-12).

Not yet covered here, and still to be read from the source: how `materializePaste` and an adapter's
`commitPaste` build a paste's ops (`packages/editing/src/clipboard/`), what `unpackSvgFiles` makes of an SVG
file (`packages/svg/src/unpack/unpackFiles.ts`), and labkit's palette drop in detail.
