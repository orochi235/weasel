---
packages: [devtools]
---

# 14.1 Devtools

Devtools reads and steers the canvases on a page from a panel outside them. It has two sides. The **page side** is
a **hook**, one object published on `window.__weaselDevtools__`, holding a **root** for each `<SceneCanvas>` that
takes the `devtools` contribution. The **panel side** is `DevtoolsPanel` and the protocol client under it. A
**transport** carries plain-data messages between the two: a direct call within one page, `window.postMessage`, or
the browser extension's ports. The panel never edits a scene: what it may change is the selection, the active tool,
and the debug overlay's flags.

| Entry | Holds | Needs |
|---|---|---|
| `@weasel-js/devtools` | `DevtoolsPanel`, `connectDevtools`, `createDevtoolsClient`, `followTrace`, `followHistory`, `createInPagePanelTransport`, and the toolkit views (`useToolReflection`, `ToolTable`, `ActionTable`, `RouteTable`, `ConflictTable`, `ResolutionView`, `RegistryBrowser`, `GestureRoute`) | React and a DOM |
| `@weasel-js/devtools/hook` | `devtools`, `attachDevtools`, `createDevtoolsHook`, `installDevtoolsHook`, `createDevtoolsRoot`, and their types | React through core |
| `@weasel-js/devtools/mount` | `lazyDevtools`, `DEV_DEVTOOLS`, `devtoolsOff`, `ShellDevtools`, `shellDevtools` | React |
| `@weasel-js/devtools/protocol` | The messages, `DEVTOOLS_PROTOCOL`, the transports, and the serializer | Nothing: no React and no core |
| `@weasel-js/devtools/style.css` | The panel's stylesheet | |

The package's `weasel.tier` is `plugin`. `@weasel-js/core`, `react`, and `react-dom` are required peers. The code
under `/hook` uses no React itself, but it imports values from `@weasel-js/core`'s root, which needs React
([§1.2](../01-orientation/02-packages.md)). `/protocol` loads neither, so an extension's background and content
scripts import it. `/mount` is the only entry a production bundle needs: it reaches the hook through a dynamic
import.

`DevtoolsLabel` and the `inspection` dep the page side reads are core's. Contributions and
`<AmbientContributionsProvider>` are [§5.13](../05-input/13-contributions.md). What the Dispatch tab shows, the
dispatch and coordinate traces as records, is [§14.2](02-traces.md). The overlay flags the panel
switches are the debug overlay's, [§4.13](../04-drawing/13-the-debug-overlay.md), which is also where frame stats
come from. History is [§2.4](../02-foundations/04-history.md) and
[§3.13](../03-the-scene/13-history-on-a-scene.md); registries are [§2.3](../02-foundations/03-registries.md). Other
debugging aids are [§14.3](03-debugging-aids.md), and the test hook whose probes the State tab shows
is under testing, [§14.4](04-testing.md). The kit shells that mount devtools by default are
[§13.1](../13-app-frames/01-the-editor-frame.md) and [§13.2](../13-app-frames/02-labs.md).

## The hook

### Taking the contribution

| Name | Shape | Meaning |
|---|---|---|
| `devtools` | `SurfaceContribution` | Id `'devtools'`, eligibility `{ always: true }`. Its `attach` installs the hook and registers the canvas. |
| `attachDevtools(api, deps, hook?)` | `(CanvasExtensionApi, ContributionDepReader, WeaselDevtoolsHook | null) => () => void` | Registers the canvas behind `api` with `hook`, which defaults to `installDevtoolsHook()`. Answers the removal. With no hook it does nothing and answers a no-op. |
| `lazyDevtools` | `SurfaceContribution` | The same entry behind a dynamic import of `/hook`. The canvas registers once the import resolves; a failed import goes to `console.error` and the canvas stays uninspected. |

Hand the contribution to every canvas with `<AmbientContributionsProvider contributions={[devtools]}>`, or to one
with `<SceneCanvas ambient={[devtools]}>`. A canvas that never takes it keeps no root, no history record, and no
coordinate trace.

### Where it is on by default

| Name | Meaning |
|---|---|
| `DEV_DEVTOOLS` | `[lazyDevtools]` when `isDev()` says a development build (`process.env.NODE_ENV`), `[]` otherwise. For an app's own provider over canvases no shell frames. |
| `devtoolsOff` | An entry with the `devtools` id and no roles. Provided, it replaces a `devtools` entry from further out, and a shell below adds none, so no canvas below takes devtools unless its own `ambient` lists it. |
| `ShellDevtools` | `{ devtools?: boolean; children? }`. The provider `<Lab>`, `EditorShell`, and forge's frames wrap their canvases in. |
| `shellDevtools(on, provided, dev)` | What `ShellDevtools` provides, below. |

`shellDevtools` decides in this order, and the first rule that applies wins:

| Condition | Provides |
|---|---|
| `on === true` | `[lazyDevtools]`, in production too |
| `on === false` | `[devtoolsOff]` |
| `provided` already holds a `devtools` entry (`devtoolsOff` included) | `[]`, deferring to it |
| `dev` | `[lazyDevtools]` |
| otherwise | `[]` |

### The hook object

```ts
function installDevtoolsHook(): WeaselDevtoolsHook | null;
function createDevtoolsHook(opts?: { schedule?: DevtoolsSchedule }): WeaselDevtoolsHook;
type DevtoolsSchedule = (flush: () => void) => void;
```

`installDevtoolsHook` publishes a hook on `window.__weaselDevtools__` once; later calls answer the same hook. With no
`window` it answers `null`. Installing also starts serving the window transport (below). `createDevtoolsHook`
builds one published nowhere, as tests do. `schedule` decides when change notices flush; the default waits for the
next animation frame, or 16 ms where there is no `requestAnimationFrame`.

| `WeaselDevtoolsHook` | Meaning |
|---|---|
| `protocol` | `DEVTOOLS_PROTOCOL`, the protocol this hook speaks. |
| `kitVersion` | Core's `VERSION`. |
| `roots()` | Each registered root's `DevtoolsRootInfo`. |
| `root(id)` | The root under `id`, for in-page readers such as the test hook. |
| `register(root)` | Adds a root, replacing any under its id. Answers its removal; removing a root that was since replaced does nothing. |
| `connect(transport, opening?)` | Serves one panel over a `PageTransport` until the panel says `bye` or the answered close is called. `opening` is a message that arrived before the transport was listened to, such as the `yo` that prompted it. The close's `reason`, if given, reaches a panel already greeted as an error. |

### Roots

A root is one canvas as the hook holds it. `attachDevtools` builds one over the canvas's api and deps; its id is
`root-N`, unique within the page.

| `DevtoolsRootInfo` | Meaning |
|---|---|
| `id` | The root's id. |
| `label` | The canvas element's `aria-label` or DOM id; else the nearest `<DevtoolsLabel value>` above the canvas; else the nearest ancestor's `aria-label`; else the root id. |
| `dimension` | `'3d'` when the canvas has a `camera3d` dep, or failing that when its first root node's pose has a numeric `position.z`; `'2d'` otherwise. |

`<DevtoolsLabel value>` is for a host framing canvases it did not write, such as a lab trial or a story frame: it
outranks a labeled ancestor, which is only a guess. A change to a label attribute on the canvas or an ancestor, or a
move under other ancestors, re-announces the root.

`createDevtoolsRoot(source)` builds a root over any `DevtoolsRootSource`, the live getters a root reads:

| `DevtoolsRootSource` | Read by |
|---|---|
| `label()`, `dimension` | `info()` |
| `scene()`, `selection()`, `select(ids)` | The scene tree and selection; `select` steers. |
| `view()` | `get-state`'s `view`. |
| `activeTool()`, `tools()`, `setTool(id)` | The tool picker. |
| `trace`, `coords` | The canvas's `DispatchTrace` and its `TraceRing<CoordTraceEntry>`. |
| `frame()` | The debug sink's stats for the last paint, or null while the frame panel is off. |
| `overlays()`, `setOverride(o)` | The debug config in effect, and the panel's flags laid over it; null drops them. |
| `registry?()` | `get-registry`; absent, the request is refused. |
| `history?` | The scene's history steps; absent, `get-history` is refused. |
| `probes?` | Name-keyed values `get-state` reads. |
| `subscribe?(listener)`, `subscribeInfo?(listener)` | Changes the source reports by area, and changes to what `info()` reads. |

| `DevtoolsRoot` | Meaning |
|---|---|
| `id`, `source`, `info()`, `probes` | As above. |
| `version(area)` | A count that rises with each change to `area`. |
| `notify(area)` | Says `area` changed. The scene and the trace report themselves while anything listens. |
| `subscribe(listener)` | Hears each change with its area. The root subscribes to the scene only while it has a listener, so a root nobody inspects holds nothing on a scene that may outlive its canvas. |
| `subscribeInfo(listener)` | Hears that `info()` may answer differently. |

A canvas root reads core's `inspection` dep (`CanvasInspection`) for its label, tools, debug flags, coordinate
trace, registry, and probes. Its history ring follows the canvas's scene: a swapped scene gets a fresh ring, so the
old scene's steps never sit beside the new one's position.

## Transports and the protocol

### Transports

```ts
interface DevtoolsTransport<Out, In> {
  send(message: Out): void;
  onMessage(listener: (message: In) => void): () => void;
}
type PageTransport = DevtoolsTransport<PageMessage, unknown>;
type PanelTransport = DevtoolsTransport<PanelMessage, unknown>;
```

| Function | From | Carries |
|---|---|---|
| `createInPagePanelTransport(hook?)` | `@weasel-js/devtools` | A panel's end to this page's own hook, which it installs when there is none. Each `yo` opens a fresh session and a matching `bye` ends it, so a remounted panel reconnects. Two clients sharing one transport get one session, the later `yo`'s; the earlier hears itself replaced. With no hook, a `yo` throws. |
| `createInPageTransports()` | `/protocol` | Both ends within one page, `{ page, panel }`. Delivery is a direct, synchronous call. |
| `createWindowPageTransport()` | `/protocol` | The page's end over `window.postMessage`. |
| `createWindowPanelTransport()` | `/protocol` | The panel's end over `window.postMessage`, what a content script uses to reach the page. |

A window transport wraps each message in a `DevtoolsEnvelope`, `{ source: DEVTOOLS_ENVELOPE, side, message }`, with
`DEVTOOLS_ENVELOPE` `'weasel-devtools'` and `side` `'page'` or `'panel'`. Each end hears only the other side's
envelopes, and only those posted from its own window, never another frame, so a panel for an iframe runs its
transport inside that frame. `isDevtoolsEnvelope(data)` tests a posted
`data`; a transport hands its listener the message unchecked, and `isPanelMessage` and `isPageMessage` test its shape before a
field is read.

**One panel per window.** An installed hook serves a single window-transport panel. A `yo` posted to the window
opens it, and the panel before it hears "another devtools panel connected to this page in place of this one",
unless the new `yo` names the same `session`. A `yo` in another protocol is refused and replaces nothing.

**The browser extension** (`apps/devtools-extension`, private, never published) hosts the same `DevtoolsPanel` in
the browser's own devtools, from one Manifest V3 source built for Chrome and Firefox, with Safari taking the Chrome
build. A content script in every frame relays envelopes between the page's window and a port to the background,
which pairs each panel with the content scripts of the tab it inspects and sends the page `bye` when the panel goes.
The panel tab appears once any frame has a hook. Roots of frames other than the top one are listed as
`frame<N>/<id>` and labeled `(frame N)`. The toolbar badge counts a tab's canvases, `•` for a hook with none.

### Messages

`DEVTOOLS_PROTOCOL` is `2`, raised on any change a panel built against the previous number would misread.

| `PanelMessage` | Meaning |
|---|---|
| `{ type: 'yo', protocol, session? }` | Opens a session. A second `yo` is a new panel instance: what the last one laid over the canvases goes. |
| `{ type: 'bye', protocol, session? }` | The panel is closing: drop its overlays and highlight and stop tracing for it. A `bye` naming another session closes nothing. |
| a `DevtoolsRequest` | `{ protocol, requestId, rootId, session? }` plus one of the requests below. A request naming another session is ignored. Untagged requests remain supported for older panels. |

| `PageMessage` | Meaning |
|---|---|
| `sup` | The handshake's answer: `kitVersion` and `roots`. |
| `root-added`, `root-removed` | A root came or went; `root-added` is sent again when a root's label or dimension changes. |
| `changed` | `areas`, each changed `DevtoolsArea` with its new version. At most one per root per flush. |
| `result` | A request's answer, by `requestId`. |
| `error` | A refusal. `requestId` is `null` for a message that was no request, such as a protocol mismatch. `code`, when given, names a refusal a panel acts on: `NO_NODE` (`'no-node'`) for a node the scene does not hold. |

Every page message carries the `session` the panel's `yo` named, so a panel sharing a channel ignores another's
traffic. `DevtoolsArea` is `'scene'`, `'selection'`, `'view'`, `'tool'`, `'trace'`, `'registry'`, or `'history'`.

| Request | Answers | Rules |
|---|---|---|
| `get-children`, `nodeId?` | `DevtoolsNodeSummary[]` | The top level without `nodeId`. |
| `get-node`, `nodeId` | `DevtoolsNodeDetail` | The summary plus `parent`, `pose`, and `data`, serialized. |
| `get-state` | `DevtoolsRootState` | `selection`, `view`, `activeTool`, `tools`, `overlays` (the canvas's flags with the panels' over them), and `probes`. A probe that throws reads `[threw: …]`. |
| `get-trace`, `cursor`, `coordCursor?` | `DevtoolsTraceSlice` | Dispatch records after `cursor`, the next cursor, and `live`, what a press at the pointer would do (null off the canvas). Coordinate records only when `coordCursor` is given. |
| `get-frame` | `SerializedValue` | The last paint's stats, or null. |
| `get-registry` | `DevtoolsRegistry` | `tools`, `actions`, `deps`, and `routingKinds`. Refused when the canvas offers no inspection. |
| `get-history`, `cursor`, `historyEntries?` | `DevtoolsHistorySlice` | Steps after `cursor`, the next cursor, and `position` (`index`, `total`, `canUndo`, `canRedo`). Every stack entry only when `historyEntries` is true. |
| `select`, `ids` | `null` | Sets the canvas's selection. |
| `highlight`, `ids` | `null` | Outlines `ids` through the debug overlay's `highlight`. |
| `set-tool`, `toolId` | `null` | Throws for an id not among the canvas's tools; `null` clears it. |
| `set-overlays`, `overlays` | `null` | `DevtoolsOverlays`, `Partial<Record<DebugFeature, boolean>>`, merged over this panel's earlier flags. Throws for a key not in `DEBUG_FEATURES`. |

A session refuses any request before `yo` ("send yo before any request"), one naming an unknown root, and one in
another protocol; a request that throws is answered with its message.

**Overrides add up across panels.** A canvas holds one override, so the hook keeps each session's part and writes
their merge: for each overlay flag the panel that opened latest wins, and highlights are the union. A session that
closes, or whose root goes, takes its part away. An override carries feature flags and `highlight` only, never a
theme or strokes.

### Serializing

```ts
function serialize(value: unknown, limits?: SerializeLimits): SerializedValue;
```

A node's `data` is the app's own type, so nothing assumes it is JSON-safe. Strings, finite numbers, booleans, `null`,
and `undefined` arrive as themselves. Functions, non-finite numbers, bigints, symbols, dates, maps, sets, typed
arrays, cycles, getters that threw, and nesting past the limit arrive as objects tagged by `$type`
(`SerializedTag`). Any other object keeps its own keys, with `$class` naming its class, and a built-in adds the state
it keeps elsewhere: a boxed primitive's `value`, the `entries` of a `URLSearchParams`, `Headers`, or `FormData`, and
the fields of an error, a regular expression, a buffer, a `URL`, a `Blob`, a `File`, or a DOM geometry object. A plain
object's own key starting with `$` gains one more `$` (`escapeKey`; `unescapeKey` undoes it and answers null for the serializer's own
keys). `serializedNumber` reads a number or a tagged non-finite one back.

| `SerializeLimits` | Default | Past it |
|---|---|---|
| `depth` | 6 | A `depth` tag. |
| `items` | 100 | Entries cut, with a `more` tag or `$more` count. A `more` tag has no `count` when only reading every entry would tell. |
| `chars` | 1000 | The string cut, ending in `…`, never inside a surrogate pair. Keys, class and function names, symbol descriptions, and a bigint's digits count; keys that read the same once cut are numbered, `long…` and `long… (2)`. |
| `values` | 10,000 | Across the whole call, each further array, map, set, or object written as a `cut` tag. |

Trace records and frame stats are served at depth 12 with no limit on items or values. A history op's args are summarized at depth
4, 20 items, and 200 characters, and a history record keeps at most 50 entries and 50 ops per entry
(`entryCount` and `opCount` give the full numbers).

### The client, without React

```ts
function createDevtoolsClient(transport: PanelTransport): DevtoolsClient;
function connectDevtools(transport: PanelTransport): DevtoolsClient; // created and opened
```

| `DevtoolsClient` | Meaning |
|---|---|
| `state()` | `DevtoolsClientState`: `status` (`'connecting'`, `'connected'`, `'error'`, or `'closed'`), `kitVersion`, `roots`, `error`. |
| `subscribe(listener)` | Hears each change to `state()`. |
| `onChanged(listener)` | Hears `changed` notices as `(rootId, areas)`. |
| `request(rootId, body)` | Sends a `DevtoolsRequestBody`; the client adds protocol, request id, root, and session. Resolves to `DevtoolsResultMap[type]`; rejects with a `DevtoolsRequestError`, the page's `message` and its `code` if it gave one. |
| `open()` | Says `yo` with a fresh session and listens. No `sup` within 5 seconds leaves it in `'error'`, rejecting what is pending, until a late `sup` from the page connects it. Callable again after `close()`. |
| `close()` | Says `bye` and stops listening; pending requests reject. It closes even when sending the `bye` throws. |

In `'error'` every request rejects. An error the page sent, or a replacement, lasts until the client is closed and opened again; a handshake that timed out ends at a late `sup`. A root that goes rejects what was
pending about it. Hearing another session's `sup` after its own puts the client in `'error'` as replaced.

| Follower | Shape | Meaning |
|---|---|---|
| `followTrace(client, rootId)` | `TraceFollower`: `read()`, `setCoords(on)` | Reads a root's dispatch trace through its cursor, from the oldest record the canvas holds. `TraceRead` has `entries`, `cursor`, `live`, and, while coordinates are on, `coords` and `coordCursor`. Turning coordinates on starts them from the oldest held. |
| `followHistory(client, rootId)` | `HistoryFollower`: `read()`, `setHistoryEntries(on)` | The same over history steps; `read()` answers a `DevtoolsHistorySlice`. |

Each follower's reads run one after another, so a read never overlaps the one before it.

## The panel { .react }

```ts
function DevtoolsPanel(props: DevtoolsPanelProps): ReactElement;
```

| `DevtoolsPanelProps` | Default | Meaning |
|---|---|---|
| `transport` | required | The panel's end of a connection. Keep it stable: a new transport closes the session and connects again. |
| `tabs` | every tab | The `DevtoolsTabId`s to show, in the panel's own order. With one, the tab bar is left out. A list naming no tab throws a `RangeError`. |
| `defaultTab` | the first shown | The tab open first. |
| `className` | | On the panel's `<section>`. |

The panel fills its container, so give the container a size, and import `@weasel-js/devtools/style.css`. A picker in
its bar chooses the root, each listed by label and dimension, and the first root is shown until one is picked.
Picking another root starts every view fresh. With no root, the body says "No canvas on this page.",
"Connecting…", or "Not connected." with the error in full.

| Tab (`DevtoolsTabId`) | Reads | Refreshes | Steers |
|---|---|---|---|
| Scene (`scene`) | `get-children` a level at a time; `get-node` for the node picked | On `scene` notices, for the open branches in view; every 500 ms while a read is failing | `select` the picked node; hovering a row sends `highlight` |
| State (`state`) | `get-state` | On `selection`, `view`, and `tool` notices, and every 500 ms, since flags and probes announce nothing | `set-tool`; `set-overlays` for each flag |
| Registry (`registry`) | `get-registry`, filtered by name beside the entry picked | On `registry`, `selection`, `scene`, and `tool` notices, and every 500 ms, since an action's `enabled` and `active` can change with no notice | |
| Dispatch (`dispatch`) | `get-trace` through `followTrace`; coordinate records behind a toggle | On `trace` notices and every 250 ms, since the live prediction moves with the pointer; keeps the last 200 of each | |
| History (`history`) | `get-history` through `followHistory`; every stack entry behind a toggle | On `history` notices; keeps the last 200 steps | |
| Frame (`frame`) | `get-state` for the `fps` flag; `get-frame` | Every 500 ms, the frame only while `fps` is on | `set-overlays { fps }` |

The frame's figures are the debug overlay's `FrameStats`: CPU time and draw calls for the last paint, overall and
per render layer. The canvas measures only while its `fps` flag is on, so the tab shows nothing else until it is.

### Toolkit views

Views over a canvas in the same page, read directly rather than over a transport. `useToolReflection({ actions?,
bindingOverrides? })` follows a canvas's tool set through `<SceneCanvas onToolsCreated>` and answers a
`ToolReflection`: `onToolsCreated`, `defs`, `tools`, `slots`, `shortcuts`, `routes`, `conflicts`, `activeToolId`,
and `hotkeyStack`. Its tools, routes, and conflicts cover what the canvas's presets bring beside its tools too, such as
the selection's move, resize, and rotate, in the `contribution` slot.

| View | Takes | Shows |
|---|---|---|
| `ToolTable` | `tools`, `slots`, `shortcuts` | Each mounted tool and each preset's entry: id, hook, slot, and switch key. |
| `ActionTable` | `actions` | Each registered action: bindings, required deps, and whether it is enabled now. |
| `RouteTable` | `routes`, `slots` | Every route those bind, with owner, slot, modifiers, and specificity. |
| `ConflictTable` | `conflicts` | Routes more than one binding claims, as a tie or a shadow. |
| `ResolutionView` | `tools`, `actions`, `activeToolId`, `hotkeyStack?`, `apple?`, `bindingOverrides?`, `resolve?` | Every binding a picked input matches, in dispatch order, the winner marked and each loser's reason. |
| `RegistryBrowser` | `categories`, `selected`, `onSelectionChange`, `detail`, `defaultOpen?`, `filter?`, `onFilterChange?` | A filterable list of categories beside a detail pane; the Registry tab is built on it. |
| `GestureRoute` | `route` | A dispatcher route drawn as a chain of badges; `gestureRouteSegments(route)` gives the segments. |

Pass `resolve` to evaluate the synthesized input against a live canvas, for example with
`input => canvas.resolveAll(input, { evaluateShadowed: true })`. The view still marks predicates that
may need more than the synthesized hit provides. The standalone view uses a stub dep registry and also
marks disabled reasons that may differ on a live canvas. `slottedTools` and
`toolSetSignature` are the helpers `useToolReflection` is built on.

## In production

Nothing of devtools runs in a production build unless something asks for it.

- **No canvas takes it by default.** `DEV_DEVTOOLS` is empty and `ShellDevtools` adds nothing outside a
  development build; a shell's `devtools` prop set to `true` turns it on anyway. `lazyDevtools` keeps the hook out of
  a bundle until a canvas attaches.
- **Trace rings record in a development build, and in any build while watched.** A `TraceRing` keeps nothing unless
  `isDev()` or something holds a `watch()`. A session watches a root's dispatch trace, coordinate trace, and history
  ring from its `yo` until its `bye`, so in production they record only while a panel is connected. A record is built
  only when the ring is recording.
- **The coordinate trace exists only once asked for.** The `inspection` dep makes it on the first `coords()` call and
  keeps it for the canvas's life; a root reads it lazily, so it is made when a panel first follows the root.
- **The live prediction is built when read.** A dispatch trace holds a function for what a press at the pointer
  would do and calls it only on `get-trace`.
- **The root watches the scene only while listened to**, and notices are coalesced to at most one per root per
  frame.
- **Frame stats need the `fps` flag**, which the Frame tab's switch lays over the canvas as an override.
- **Overrides leave with their panel.** A `bye`, a closed session, or a removed root drops that panel's flags and
  highlight.

## Read from

`packages/devtools/package.json`, `README.md`, and `src/` (`index.ts`, `hook.ts`, `protocol.ts`, `mount.tsx`,
`hooks.ts`, `client.ts`, `inPageTransport.ts`, `trace.ts`, `history.ts`, `tabs.ts`, `DevtoolsPanel.tsx`,
`RootPicker.tsx`); `src/page/` (`attach.ts`, `hook.ts`, `root.ts`, `followRing.ts`, `canvasSubscribe.ts`,
`session.ts`, `handlers.ts`, `notices.ts`, `overrides.ts`, `history.ts`, `protocol.ts`, `transport.ts`,
`messageShape.ts`, `serialize.ts`); the doc comments and polls of `src/views/` (`SceneView.tsx`, `StateView.tsx`,
`RegistryView.tsx`, `DispatchView.tsx`, `HistoryView.tsx`, `FrameView.tsx`, `RegistryBrowser.tsx`,
`GestureRoute.tsx`); the props of `src/toolkit/` and `useToolReflection.ts`; from core,
`canvas/deps/inspection.ts`, `canvas/hud/devtoolsLabel.tsx`, and `canvas/extension/ambientContributions.tsx`;
`packages/routing/src/interactions/dispatcher/records/dispatchTrace.ts`; and `apps/devtools-extension/README.md`,
`manifest.ts`, and `src/background/frames.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: the columns and detail panes of each tab's view
(`NodeDetail`, `TraceTable`, `CoordTable`, `HistoryTable`, `DecisionPath`, `FallthroughDiagram`), the shapes of
`DevtoolsToolEntry`, `DevtoolsActionEntry`, and `DevtoolsDepEntry` field by field, and the extension's relay,
content bridge, and port transport (`apps/devtools-extension/src/background/relay.ts`, `content/bridge.ts`,
`panel/portTransport.ts`).
