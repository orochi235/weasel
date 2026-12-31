# Extending weasel

How to add a feature to a weasel canvas: the units a feature is made of,
the common extension points, and mounting tools in a host of your own.

## Extension units

| Unit | What it is | How it installs |
|---|---|---|
| **Action** | An operation: `start`/`onMove`/`onEnd` for a gesture, or one `run` | Named by a binding, or registered as a contribution's `actions` |
| **Binding** | A gesture spec bound to an action id, optionally scoped to views (`opts.views`) | A contribution's `bindings`, or an action's `defaultBinding` |
| **Layer** | A `RenderLayer`: draw commands for one frame, told which view it is drawing for (`data.viewId`) | A contribution's `overlay`, or the `layers` prop |
| **Registered layer** | A layer that also hit-tests, painted above every view | A contribution's `layers`, or `api.registerLayer` |
| **Dep** | A named live source actions read (`view`, `scene`, `rootView`, `pointer`, …) | A contribution's `deps`, or `useDepSource` |
| **View** | A second camera over a rect of the surface, with input routed to it | A contribution's `views`, the `views` prop, or `<CanvasView>` |
| **Tool** | A contribution the user switches into (`eligibility.focus`), with scratch and previews | `useTools` / the `tools` prop |
| **Contribution** | A whole feature: any of the roles above, plus `attach`, frame hooks and `requires` | `<SceneCanvas ambient>` |
| **Preset** | What an app opts into: standard actions, tools, ambient bindings, selection chrome and contributions together | `<SceneCanvas features>` |

`SurfaceContribution` is the unit a feature ships as. Every role is optional,
installing the entry installs every role it declares, and removing the entry
removes them:

```ts
interface SurfaceContribution {
  id: string;
  eligibility: Eligibility;           // when its bindings are live
  bindings?: GestureBinding[];
  actions?: Action[];
  menus?: MenuDef[];                  // always for an ambient entry, while active for a tool
  deps?: { [name]: () => value };     // live while the entry is installed
  watch?: (changed) => () => void;    // says when a dep source may answer differently
  overlay?: RenderLayer | RenderLayer[];
  overlayPosition?: 'top' | 'before-selection' | 'after-selection';
  presentation?: ToolPresentation;    // how a palette shows it
  layers?: RenderLayer[];             // registered and hit-tested, in entry order
  views?: CanvasViewProps[];
  markers?: ViewMarkerProps[];        // as `<ViewMarker>` elements would draw
  attach?: (api, deps) => () => void; // anything the roles cannot say
  beforePaint?: (ctx) => void;        // every frame, before it paints
  afterPaint?: (ctx) => void;         // every frame, once its pixels land
  requires?: { core?: string };       // semver ranges it was written against
}
```

`mergeContributions(...bundles)` concatenates several features' entries and
throws on a duplicate entry id, dep name, view id or marker id.

### Presets

A package ships its behavior as a `FeaturePreset`, and an app turns it on by
passing the object beside core's: `features={[presets.draw, pathTools.pathTools]}`. An
app that does not import a preset never loads its code.

```ts
interface FeaturePreset {
  id: string;
  label?: string;                      // what a listing calls it; absent, the id
  actions?: Action[];                  // standard actions: `actions` and `tune` reach them
  tools?: (BuiltinToolId | ToolSet | Tool)[]; // mounted in the canvas's registry
  ambient?: (options) => Contribution; // always-live bindings, under a takeover too
  chrome?: ChromeId[];                 // selection chrome drawn only while it is on
  chromeRules?: VisibilityRules;       // default visibility for chrome of its own
  moveBehaviors?: MoveBehavior[];      // folded into every move the ambient bindings run
  resizeBehaviors?: BoundsConstraint[]; // folded into every resize, after the canvas's own
  snapSources?: SnapSource[];          // asked by every snap session on the canvas
  layers?: Record<string, CustomLayerEntry>; // render-stack slots, under `<SceneCanvas layers>`
  pathEdit?: PathEditExtension[];      // what it adds to path edit
  routing?: NodeRoutingEntry[];        // classifies nodes, ahead of `<SceneCanvas routing>`
  insertNodeFactories?: InsertNodeFactories; // builds the inserts its kinds name
  shapes?: (NodeShapeEntry | PresetNodeShape)[]; // painters, registered while it is on
  properties?: NodePropertiesEntry[];  // what a SelectionPanel given the same presets edits
  contributions?: SurfaceContribution[]; // installed beside `ambient`
  refines?: string[];                  // preset ids whose actions its own go ahead of
  includes?: FeaturePreset[];          // presets it turns on with itself
}
```

Actions register in preset order, and a preset goes ahead of the presets it
`refines`, by id: core's `anchorKeys` refines `nudge`, `delete`, and `escape`, so
anchor nudging is tried before node nudging on the same arrow key. A preset
with only `actions`, built-in `tools`, and `includes` is a bundle, pure
grouping; one with any other role is an atom, whose parts only work together.
`describePresets` reports both as data (each one's own action and tool ids,
its includes, and whether it is an atom) for a tool that lists or rearranges
them, such as the asset editor's Bundles asset. Core's own presets are exported the
same way (`presets.select`, `presets.edit`, `presets.pathfinder`, …), and `<SceneCanvas>`
resolves no names, so a bundle holds just the presets it was handed. Where
presets are picked by name, `namedFeatures` in `@weasel-js/editing`
maps core's names to the objects, at the cost of loading every core preset.

A `ToolSet` names a group of tool ids, and other sets, as one unit: `defaultTools`,
a preset's `tools`, and `ToolPalette`'s `include` each take one. Core ships `VIEW_TOOLS`,
`@weasel-js/editing` `SELECT_TOOLS`, `SHAPE_TOOLS` and `KIT_TOOLS` over the three, and a
package ships its own (`@weasel-js/path-tools`' `PATH_EDIT_TOOLS`, `DRAW_TOOLS`, `SLICE_TOOLS`,
`RESHAPE_TOOLS`, …; `@weasel-js/text-tools`' `TEXT_TOOLS`); `withoutTools(set, ...omit)` leaves some
out, so an app takes "everything but the warps" without
listing ids that a new built-in would then miss. A set made with
`toolSet(id, members, { stack: true })` is a stack: a palette gives its tools one
button that opens a menu of them, as `WARP_TOOLS` is. `ToolPalette` stacks the
stacked sets inside its `include`, or the sets and id lists its `stacks` names in
their place. A set names ids, not tools,
because a tool is built by a hook holding its state: whatever mounts the set
supplies each tool, core for its built-ins and a package's own hook for its.

A `PathEditExtension` is how a package adds to path edit without core knowing
it: `marks` draws on the open path under its anchors, `parts` adds points to
press (each a hit kind, optionally under a chrome id of its own), `markAt` and
`deleteMark` let a click select one of its marks and Delete remove it, `drag`
takes a share of an anchor or handle drag as it starts, and `finishEdit`
finishes every edit of a path so what it keeps true holds. A drag share can
name anchors that follow an anchor drag and by how much (`weights`), place a
dragged handle after the locks (`handle`), claim the wheel mid-drag (`wheel`),
and draw overlays while the drag lasts (`overlays`).
`representation` reads a node whose path was drawn from another form kept on
`data.representation`, named by its `kind`: `editPath` gives what path edit
shows and moves in place of the drawn path, `store` turns an edit of it back
into the drawn path and the form, `anchorMarkers` shapes each anchor's marker,
and `segmentPress` takes a press on the outline in place of Bend segment. A
form no representation on the canvas reads is edited as its drawn path, and
the edit drops it, as does any writer that replaces the path some other way.
`@weasel-js/path-tools` builds its curvature comb, poise grips, path
constraints, Drape, handle snapping, and spiro curves this way.

### Frame hooks

`beforePaint` and `afterPaint` run on the surface's own frame loop, so they
stop with it while the canvas is hidden or scrolled away. Neither asks for a
frame: the loop runs when something requested a redraw, and a hook that
animates keeps it running by calling `ctx.requestFrame()` each frame it still
has work for. The context carries:

| Field | What it is |
|---|---|
| `time` | The frame's timestamp, on `performance.now()`'s clock; both hooks of one frame see the same value |
| `view` | The surface camera the frame paints with |
| `requestFrame()` | Ask for another frame |
| `deps` | The surface's deps, as `attach` reads them |

- **Order is the order the surface lists its entries** — registered tools
  first, then `ambient` in array order — for both hooks.
- **A hook that throws is skipped, not fatal.** The other hooks and the paint
  go on, and the throw is reported through `console.error` the first time,
  naming the entry.
- **`afterPaint` runs only on a frame whose pixels landed.** A frame the
  renderer could not paint runs `beforePaint` and nothing after.
- **An entry without hooks costs nothing.** The surface subscribes to each
  phase only while some entry declares it.

The default long-press feedback is the small example: its `afterPaint` asks
for the next frame while the ring is filling, and stops asking when the press
ends.

### Version requirements

`requires` names the kit versions an entry was written against, as npm-style
ranges: `{ core: '^1.7' }`. The surface checks it when the entry installs. A
mismatch warns in development; `<SceneCanvas versionCheck="strict">` throws
instead, and `"off"` skips the check. Only core reports its version today, so
`core` is the only key.

The matcher reads `^`, `~`, the comparison operators, partial versions (`1.7`,
`1.x`, `*`), space for "and" and `||` for "or", but not hyphen ranges. A
prerelease sorts below its release. `satisfiesRange(version, range)` and
`checkRequirements(requires)` are the same check, exported for a host that
installs entries itself.

### Eligibility

A tool is the entry that declares `eligibility.focus`. Plenty of things route
input without being one: chrome that owns its own presses, an always-on
viewport behavior, a feature that only ever reacts to its own affordances.
Those declare a different condition:

- `focus` — selectable as the focused entry, one at a time.
- `offhand` — also live while a key is held.
- `always` — live whatever is focused.
- `claimed` — live only for input that hit one of this entry's own
  affordances: a hit whose `owner` is the entry's id, or one of the ids a
  `claimed: [ids]` list names (`createDiagramPortsContribution` lists its port layer's). No
  keystroke reaches it.
- `keymap` — live only while it is the innermost open keymap, at the hotkey
  tier (open one with a leader, `createKeymapContribution`).
- `capabilities` — a modality filter over whichever of the above holds.

The conditions are a set, not a choice: the hand tool is palette-selectable
*and* held-key engaged. A `claimed` entry must give its bindings a target that
consults the affordance (a `hitPredicate` or `affordance:<kind>`), or its
own exclusive claim filters them out — a dev-only warning names it if that
happens.

### Worked example: the minimap

`createMinimapContribution` (`packages/minimap/`) uses every
role:

| Role | What it holds |
|---|---|
| `views` | The minimap: a view at `rect`, its camera a fit over the scene |
| `actions` | `minimap.center`, `minimap.pan`, `minimap.zoom` and `minimap.touchZoom`, which move the main camera (the last two unless `zoom: false`) |
| `bindings` | `pointerDown` → center, `drag` → pan, wheel, trackpad pinch and Safari's pinch → zoom, and a two-finger touch → pinch, all with `views: ['minimap']` |
| `overlay` | The visible-rect indicator, and a crosshair where the pointer is in the other view |
| `attach` | Subscribes to the pointer store and repaints while the crosshair shows |

```tsx
const minimap = useMemo(() => createMinimapContribution({ rect: { x: 8, y: 8, width: 160, height: 110 } }), []);
<SceneCanvas ambient={[minimap]} … />
```

Rules it depends on, each general:

- **A binding scoped to a view outranks the rest there.** Inside the minimap
  the select tool's drag is live at the active tier, which outranks the
  minimap's always-on entry. A binding whose `views` names the view the input
  landed in wins over every binding that does not, whatever their tiers.
- **Inside a view, `view` is that view's camera.** That is what makes every
  other action work in a view. An action there that must move the main camera
  reads `rootView`.
- **A layer paints in every view unless it declines.** One layer array paints
  the surface and every view; a layer that belongs in one view checks
  `data.viewId`. Registered layers are the exception: they paint above every
  view and inside none, so chrome that has to appear inside a view is an
  `overlay`, never a registered layer.
- **An overlay shared by several canvases finds each one by its key.** A
  contribution's `overlay` is one layer in every canvas the entry is
  installed in. What `attach` reads per canvas, such as its scene, is kept
  under `api.canvasKey`, and `draw` finds it again with
  `canvasKeyFrom(data)`, which every view of that canvas carries too.

The HUD is the other example: `useHudContribution(hud)` is one entry carrying
its input routing and an `attach` that binds its registered layer.

## Custom layers

The `layers` prop on `<SceneCanvas>` is a map of named slots. Standard slot
keys (`grid`, `scene`, `selectionOverlay`, `cellHighlight`, `pathEditingOverlay`, `dispatcherOverlay`) take a slot config;
**any other key** is a custom layer, and its value carries a `.layer` field:

```tsx
import type { CustomLayerEntry, RenderLayer } from '@weasel-js/core';

const badge: RenderLayer<unknown> = {
  id: 'badge',
  label: 'Badge',
  // Screen space: CSS pixels from the canvas's top-left, whatever the camera does.
  space: 'screen',
  draw: () => [
    { kind: 'path', path: { kind: 'rect', x: 8, y: 8, width: 120, height: 24 }, fill: { paint: { color: 'rgba(0,0,0,0.6)' } } },
  ],
};

<SceneCanvas
  width={640} height={480}
  scene={scene}
  layers={{
    badge: { layer: badge, after: 'selectionOverlay' } satisfies CustomLayerEntry,
  }}
/>
```

A layer's `draw` returns `DrawCommand`s; nothing in the kit hands a layer a 2D
context. A layer with no `space` is in world space and must not apply the view
transform itself.

`after` and `before` reference a `StandardSlotName` or another custom entry's key. Omit both and the
layer goes after every standard slot (the top of the stack). Multiple
custom entries can share an anchor; insertion order within an anchor is
the iteration order of the `layers` map.

A `RenderLayer<TData>` is `{ id, label, draw(data, view, dims) }` plus
optional `space`, `deps`, `subscribe`, `defaultVisible`, `alwaysOn`, `effects`,
`retain` and `hitTest`. Build them with the helpers the kit
exports: `createTextLayer`, `createPathLayer`, `createChildrenLayer`,
`createSelectionOverlayLayer`, `createTilePattern` — and, from
`@weasel-js/guides`, `createGridLayer`, `createCellHighlightLayer` and
`createGuidesLayer`.

The `grid` and `cellHighlight` slots take a pre-built layer, like any custom
entry: `layers={{ grid: { layer: createGridLayer({ spacing: 20, bounds }) } }}`.
A `FeaturePreset` fills slots the same way through its own `layers`, which is
how `createGridPreset` brings its grid; a slot `<SceneCanvas layers>` names,
`null` included, overrides the preset's.
`scene` and `selectionOverlay` take one too, in place of the layers the canvas
would build from a config.

`deps` opts a layer into command caching — see [concepts.md](./concepts.md#layer).

## Custom affordances

Affordances are reusable chrome primitives. Each affordance is a small object: `{ id, regions, regionsAt?, decorate? }`, its regions each carrying their own paint and hit radius. Tools that want chrome (selection handles, anchor dots, snap-target highlights, etc.) compose affordances into their overlay rather than reimplementing the hit-test logic inline.

```ts
import { composeAffordanceLayer } from '@weasel-js/core';
import { defineTool } from '@weasel-js/routing';
import { hitPredicate } from '@weasel-js/gestures';
import { createCornerResizeAffordance } from '@weasel-js/editing';

// 1. Build an affordance instance via a kit-shipped factory.
const corners = createCornerResizeAffordance({
  handleHitRadius: 8,    // screen-px hit radius
  handleSize: 8,         // screen-px visual size
});

// 2. Compose multiple affordances into a single overlay RenderLayer.
const overlay = composeAffordanceLayer(
  'my-tool-overlay',
  'My tool chrome',
  [corners /*, ...other affordances */],
);

// 3. Plug it into your tool's overlay field, and bind the gestures that
//    should reach your actions when a press lands on that chrome. A press on a
//    handle reports its `handle:<corner>` kind and carries the region's
//    `initialScratch` as its payload.
const isMyHandle = hitPredicate((hit) => {
  const handle = hit as { kind?: string; owner?: string } | null;
  return handle?.owner === 'my-tool-overlay' && handle.kind?.startsWith('handle:') === true;
});
const myTool = defineTool({
  id: 'my-tool',
  overlay,
  actions: [myResizeAction],
  bindings: [
    { spec: { kind: 'drag', target: { kindOf: isMyHandle } }, actionId: 'my-tool.resize' },
  ],
});
```

Affordances read state from `ChromeState` — a kit-built read-only object that Canvas constructs each render. `ChromeState` exposes:

- `selection: readonly NodeId[]` — currently selected ids.
- `multiActive: boolean` — true when ≥2 ids are selected in multi-mode.
- `boundsOf(id): FramedRect | null` — overlay-aware bounds (returns ghost bounds during a drag).
- `unionBounds: FramedRect | null` — multi-union AABB when `multiActive`.
- `modifiers: ModifierState` — alt/shift/meta/ctrl at the time of the call.

Every layer's `hitTest` is consulted on pointerdown, and the result rides the gesture as `InvocationCtx.drag.affordance` — so an affordance hit fires the action bound to it even when a different tool is active.

A layer that owns its chrome outright returns `strength: 'exclusive'` from its `hitTest`. That bars every binding whose `target` doesn't consult the affordance — a `kindOf` predicate built with `hitPredicate`, or the `affordance:<kind>` form — so a tool needs no predicate of its own to keep its hands off; a bare `{ kind: 'drag' }` simply doesn't compete for a claimed press. The default, `'shared'`, competes on scope and specificity as bindings always have.

**A claim bars a whole gesture protocol, so bind every gesture in it.** `claimedKinds: ['pointer']` is one token covering `pointerDown`, `click` and `drag` — at the event level the first two are the same press told apart by stage. Claim it and bind only `drag`, and the pointerdown matches nothing that consults the affordance: the dispatcher drops the press, and the drag it would have grown into never happens. The kit says so — `exclusive claim by "<layer>" matched no binding` — and the chrome looks simply dead. Bind all three, even when two of them do nothing but absorb the press.

A tool can still decline hits explicitly (`target: { kindOf: hitPredicate((hit) => hit == null) }` matches only presses that landed on the scene), but that is for cases the claim doesn't cover.

### Naming a target

`spec.target` takes one of the forms below. Reach for a predicate when you need
one; the string forms are shorter and rank higher in specificity, so a binding
that can say what it wants in a string should.

| Form | Matches | Rank |
| --- | --- | --- |
| `'empty'` | a press on open canvas | 1 |
| `'selected-body'` / `'unselected-body'` | a press on a node body, by selection state | 1 |
| `kind:<k>` | a press on a body whose **routing-trait kind** is `<k>` | 2 |
| `kind:<k>:selected` | the same, and that body is in the selection | 3 |
| `affordance:<k>` | a press on chrome whose hit `kind` is exactly `<k>` | 2 |
| `{ kindOf: hitPredicate((hit, bodyTarget) => …) }` / `{ kindOf: bodyPredicate((bodyTarget) => …) }` | anything you can decide in code | 1 |

`<k>` in the `kind:` forms is a name from the `routing` prop — the same
vocabulary that names `Hit.kind`, not a second one. Without `routing` the kit
infers `'text'` / `'path'` / `'image'` from the data shape, and `'group'` / `'boolean'` from the node; `routing={[]}`
opts out and makes every `kind:` target unmatchable.

Rank is the first element of the CSS-style specificity tuple: within one
scope, a higher-ranked target wins the gesture. Predicates rank 1 no matter
how narrow they are, because nothing can tell statically whether a `kindOf`
means "the rotate ring" or "anything at all".

A predicate declares whether it reads the hit, and the two builders are how:
`hitPredicate` for one that does, `bodyPredicate` for one that decides from
the body class alone. An exclusive claim bars the second kind, so chrome over
a node never reads as that node's body. A bare function is a type error.

`affordance:<k>` is an **exact** match including any parameter, so
`affordance:anchor:3` names one anchor and there is no `affordance:anchor`
that names them all — that one wants the `isAnchor` predicate.

## Custom gesture behaviors

A behavior plugs into an action's behavior chain — via `BindingOptions.behaviors`
on the binding that reaches it, or via the options `<SceneCanvas>` forwards
(`selectTool.move.behaviors`, `selectTool.resize.behaviors`, …). Snapping is
not a behavior; a custom snap target is a snap source ([snapping.md](./snapping.md)):

```ts
interface ActionBehavior<TPose, TProposed, TMoveResult, TEnd extends BehaviorEnd = BehaviorEnd> {
  defaultTransient?: boolean;
  onStart?(ctx: GestureContext<TPose>): void;
  onMove?(ctx: GestureContext<TPose>, proposed: TProposed): TMoveResult | void;
  onEnd?(ctx: GestureContext<TPose>, end: TEnd): Op[] | null | void;
  onCancel?(ctx: GestureContext<TPose>): void;
  onSettled?(ctx: GestureContext<TPose>, committed: boolean): void;
}
```

Each action pins the proposed/result shape; pick the matching alias
(`MoveBehavior<TPose>`, `BoundsConstraint<TPose>` for resize, `RotateBehavior<TPose>`,
`InsertBehavior<TPose>`, `LassoSelectBehavior`, `CloneBehavior<TPose>`).

**Rules of thumb:**

- `onMove` returns a partial result to refine what was proposed (for move,
  `{ transform: { kind: 'translate', dx, dy } }`); `void` leaves it alone. Behaviors run in
  array order — later behaviors see your refinement.
- A move behavior's result can also carry `poses`, a preview pose per id in
  that node's stored frame. For a dragged id it replaces the group transform
  this frame, unless a moving frame carries that node; any other id is shown
  there for this frame only, and committing it is the behavior's job.
  `opaque` names the ids whose preview
  paints at full opacity rather than as a ghost.
- `onEnd` decides commit ops. First non-`undefined` return wins: `Op[]`
  commits, `null` aborts, `undefined` falls through to the next behavior
  or the action's default ops (move emits one `ops.setPose` per id).
  Every behavior's `onEnd` runs, with `end.answered` true once an earlier one
  has answered or thrown; after a throw nothing commits, and the first error
  is rethrown once all have run.
- A move behavior that claims the commit but places only some of the
  dragged nodes returns `end.translateOps(ids)` beside its own ops: the
  action's default translate for those dragged roots and the descendants
  that follow them.
- `onCancel` runs in place of `onEnd` when the gesture is canceled (Esc,
  pointercancel). Release anything held outside the gesture in both.
- `onSettled` runs once per gesture, after the commit's ops have applied (or
  the cancel has run) and the preview overrides are gone — the place to act
  on the pose the document now holds. `committed` is false when the gesture
  was canceled, aborted by a behavior, released with nothing to commit, or
  refused by a container its ops dropped something into, and true otherwise: the action or a behavior made the commit, a behavior
  claiming it with no ops included. For move, resize, and rotate it is the
  value `onRunEnd` receives. Move, resize, rotate, insert, and
  lasso-select call it, and every behavior's runs even if another's throws.
- `ctx.scratch` is a per-gesture mutable map, wiped on every `start`.
  Namespace by behavior id to avoid collisions:
  `ctx.scratch['snapToContainer']`.
- `defaultTransient: true` makes a move, resize or rotate commit through
  `scene.untracked` (no history entry) unless the binding sets `transient`
  explicitly.

**Reference behaviors in the source:**

- `packages/editing/src/actions/move/behaviors/snapToContainer.ts` — scratch state, dwell timer, custom `onEnd`.
- `packages/editing/src/actions/resize/behaviors/clampMinSize.ts` — width/height clamp.

### Move behaviors

Everything a move does beyond translating the selection is a behavior. The move
action itself captures the drag at press, runs the chain on each pointer move
and on release, and commits a plain translate when no behavior claims the
commit.

The chain is the binding's behaviors in array order, then the ones the action
adds itself:

| Behavior | From | What it does | Turned on by |
|---|---|---|---|
| `snapToContainer(...)` | `@weasel-js/editing` | After the pointer dwells over a container, snaps each dragged node to the slot `findTarget` gives it, and reparents on release. | in `behaviors` |
| `swapOnDrop(...)` | `@weasel-js/editing` | After one dragged node rests over another it may trade places with for `dwellMs`, previews the other in the dragged one's start place, outlines it and shows the `swap` cursor; released there, the two trade places, parents and stacking order. | in `behaviors`, for a `targetAt` or wait of its own |
| `snapBackOrDelete(...)` | `@weasel-js/editing` | Released near where it started, the selection returns home; released far away, it returns or is deleted. | in `behaviors` |
| `momentum(...)` | `@weasel-js/core` | Keeps a flicked node coasting after release, and records the whole flick as one undo step. | in `behaviors` |
| swap drop | the move action | `swapOnDrop(...)` with its defaults, ahead of the drops below: the target is the node `nodeAtPoint` hits, or its first ancestor `swappable` accepts. | the move binding's `swapOnDrop: 'dwell'` param |
| layout drop | the move action | Drops the selection into the layout container under it: previews the slot and the siblings that make room, and commits the container's `commitDrop`. Released outside every layout container, each source container's `releaseDrop` decides, and a node let go outside its container leaves it. | a layout on a container (`SceneNode.layout`) |
| page drop | the move action | Keeps a paged scene's content on its pages: a page's child released on another page moves into it, and one released off every page goes to the top of the tree with the pasteboard on, or stays in its page with the pasteboard off. | a paged scene |
| reparent on drop | the move action | Reparents the selection under the node the pointer is released over, keeping where it was dropped. | the move binding's `reparentOnDrop: 'top' \| 'above'` param |

Order decides two things:

- **Shaping.** Each behavior's `onMove` sees the drag as the ones before it
  left it, so the layout drop, which runs last, places the selection where a
  snap already put it.
- **Who commits.** On release the first behavior to return ops owns the commit.
  A binding's behavior that claims it preempts a swap drop, an armed swap preempts a layout drop, and a layout drop
  a container takes preempts the rest. A layout release, a page drop, and a reparent share one plan: whichever of
  them answers first lands every dragged root where it would go alone, so a page child crosses pages while a node
  nested in a group is reparented under the pointer. `end.answered` tells a later behavior that this has happened.

The ones the action adds are built from its deps for each drag, and are not
exported: a layout is configured on its container, a page drop by the scene
having pages, and swapping and reparenting by the binding's params.
Which two nodes may swap is the `canSwap` dep's to say, after the fixed rules
in `swappable` (two different nodes, neither inside the other, neither locked);
without one, two nodes of one `kind` and one size swap. The `swap` action, in
`presets.arrange` and `presets.swap`, trades two selected nodes by the same rule
and the same commit, `swapOps`. They use the same hooks as any other behavior:

| Hook | Layout drop | Page drop | Reparent on drop |
|---|---|---|---|
| `onMove` | Picks the container, places each dragged node, and returns the displaced siblings as `poses` and `opaque`; with a reflow transition it glides them there | — | — |
| `onEnd` | Returns the drop's ops, or the release and exit ops with the default translate for what no container claimed; aborts the commit when a drop or release it took has nothing to write | Returns the moves onto, off, or between pages for a drag that crosses one; aborts when one is refused | Returns reparent, layer, and transform ops for the node under `end.pointer` |
| `onSettled` | Settles each glide onto the pose the document now holds | — | — |

A behavior can also set the cursor the drag shows by returning `cursor` from
`onMove`; the last behavior to name one wins, and the swap drop names the
`swap` glyph while it is armed.

`end.pointer` is where the pointer was let go, in world coordinates; without one
on the release, it is the last move's.

## Custom node kinds

A node kind of your own takes a painter that draws it and says what part of
it is grabbable, a factory the `insert` action builds it with, a tool binding a
drag to that action, and, for routing and a properties panel, a classifier and
a schema. The gem here is all of them. Every snippet in this section and in
[Custom actions](#custom-actions) is a region of `tests/consumers/gem-extension/`,
a package that imports only public entries: its scenario inserts a gem, edits it
in the panel and with a tool, undoes, saves and loads, and turns the feature off,
both against the repo's source and installed from packed tarballs
(`npm run test:smoke:consumer`). `npm run check:doc-imports` fails when a snippet
here stops matching it.

<!-- snippet: tests/consumers/gem-extension/src/gem.ts#gem-kind -->
```ts
import { solid } from '@weasel-js/paint';
import { type InsertNodeFactory, type NodeShapeEntry, type RectPose } from '@weasel-js/core';
import { defineTool } from '@weasel-js/routing';
import { pathFromD } from '@weasel-js/geom';
import { INSERT_DRAG_MODS, INSERT_REPOSITION_BINDING } from '@weasel-js/editing';

export interface GemData { gem: { color: string; facets: number } }

export const GEM_BLUE = '#3a7bd5';

export const isGem = (data: unknown): data is GemData =>
  typeof data === 'object' && data !== null && 'gem' in data;

/** The gem's outline: a polygon of `facets` corners inscribed in the pose box, the first at the top. */
export function gemOutline(pose: RectPose, facets: number) {
  const corners = Array.from({ length: facets }, (_, i) => {
    const turn = (i / facets) * 2 * Math.PI;
    return `${pose.x + (pose.width / 2) * (1 + Math.sin(turn))} ${pose.y + (pose.height / 2) * (1 - Math.cos(turn))}`;
  });
  return pathFromD(`M${corners.join(' L')} Z`);
}

// Paints the gem, and picks it by its outline rather than its pose box.
export const gemShape: NodeShapeEntry<unknown, RectPose> = {
  id: 'app:gem',
  matches: (node) => isGem(node.data),
  paint: (node, pose) => {
    const { gem } = node.data as GemData;
    return [{ kind: 'path', path: gemOutline(pose, gem.facets), fill: { paint: solid(gem.color) } }];
  },
  silhouette: (node, pose) => gemOutline(pose, (node.data as GemData).gem.facets),
};

// The data an insert of kind `gem` gets; the insert dep adds the id, layer, pose, and undo.
export const gemInsert: InsertNodeFactory = () => ({ data: { gem: { color: GEM_BLUE, facets: 4 } } satisfies GemData });

// A declarative shell over `insert`: the binding's `params.kind` names the factory.
export const gemTool = defineTool({
  id: 'gem',
  keybinding: { key: 'J' },
  capabilities: ['shape.create'],
  cursor: 'crosshair',
  presentation: { label: 'Gem', group: 'shape' },
  bindings: [
    { spec: { kind: 'drag', mods: INSERT_DRAG_MODS }, actionId: 'insert', opts: { params: { kind: 'gem' } } },
    INSERT_REPOSITION_BINDING,
  ],
});
```

`paint` and `silhouette` work in world coordinates, before the pose's rotation,
which the kit applies around them. `INSERT_DRAG_MODS` and `INSERT_REPOSITION_BINDING`
give the tool the built-in shape tools' Shift to constrain, Alt to draw from the
center and Space to reposition. A painter runs after the built-ins that claim a
node by its data (`text`, `path`, `shape`, `image`), so keep its `matches` off
those fields, or register it with `{ priority: 'high' }`.

`createNodeKindPreset` packages them as one preset, each trait handed to its owner
while the preset is on and released when it goes:

<!-- snippet: tests/consumers/gem-extension/src/index.ts#gem-feature -->
```ts
import { createNodeKindPreset } from '@weasel-js/core';
import * as presets from '@weasel-js/editing/presets';
import { GEM_BLUE, gemInsert, gemShape, gemTool, isGem } from './gem.js';
import { tintTool } from './tint.js';

/** The whole feature as one preset: the kind's routing, painter, insert factory, and properties, and its tools,
 *  with editing's `presets.insert`, whose `insert` action and dep the gem tool inserts through. */
export const gemFeature = createNodeKindPreset({
  id: 'app:gem',
  label: 'Gems',
  kind: 'gem',                      // routing kind, properties name, insert kind
  matches: isGem,
  shape: gemShape,
  insert: gemInsert,
  properties: {
    schema: {
      name: 'Properties',
      members: {
        gem: {
          name: 'Gem',
          members: {
            'data.gem.color': { kind: 'color', name: 'Color', description: 'The fill of every facet.', default: GEM_BLUE },
            'data.gem.facets': { kind: 'number', name: 'Facets', description: 'How many corners the outline has.', default: 4, min: 3, max: 12 },
          },
        },
      },
    },
  },
  tools: [gemTool, tintTool],
  includes: [presets.insert],
});
```

A canvas and a panel given the same presets agree on what a gem is. Share one
selection between them, and keep it in the scene so undo restores it:

<!-- snippet: tests/consumers/gem-extension/src/editor.tsx#gem-editor -->
```tsx
import { IconRegistryProvider } from '@weasel-js/icons/react';
import { SceneCanvas, type FeaturePreset, type RectPose, type Scene, type SceneCanvasHit, type ToolsApi } from '@weasel-js/core';
import { SelectionPanel } from '@weasel-js/ui-canvas';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import { gemFeature } from './index.js';
import { useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';

const FEATURES: readonly FeaturePreset[] = [presets.draw, gemFeature];

/** A canvas and a properties panel given the same presets, over one scene and one selection. */
export function GemEditor({ scene, features = FEATURES, onToolsCreated, onClick }: {
  scene: Scene<unknown, 'default', RectPose>;
  features?: readonly FeaturePreset[];
  onToolsCreated?: (tools: ToolsApi) => void;
  onClick?: (hit: SceneCanvasHit | null) => void;
}) {
  // Kept in the scene, so the canvas, the panel, and undo all read one selection.
  const selection = useSelection({ scene });
  return (
    <IconRegistryProvider icons={kitIcons}>
      <SceneCanvas
        scene={scene} selection={selection} width={640} height={480} features={features}
        onToolsCreated={onToolsCreated} onClick={onClick}
      />
      <SelectionPanel scene={scene} selection={selection} features={features} />
    </IconRegistryProvider>
  );
}
```

A canvas's own `routing` and `insertNodeFactories`, and a panel's `properties`,
keep any name they give over a preset's; `nodeTraitsOf(features)` reads the
merged traits. A preset's painters go in the scene's own registry,
`nodeShapesOf(scene)`, so a canvas of another scene does not paint with them.
Two presets giving one kind different values throw. A preset's tool whose
`insert` kind nothing on the canvas builds is left out of the canvas's tools.

The same pieces can still be installed one by one. `registerNodeShape` is the
process-wide path, for every scene, a headless render included, so whatever
registers a painter releases it:

<!-- snippet: tests/consumers/gem-extension/src/oneByOne.tsx#gem-one-by-one -->
```tsx
import { useEffect } from 'react';
import { SceneCanvas, registerNodeShape, type RectPose, type Scene, type ToolsApi } from '@weasel-js/core';
import { gemInsert, gemShape, gemTool } from './gem.js';
import * as presets from '@weasel-js/editing/presets';

const FEATURES = [presets.draw];
const TOOLS = { gem: gemTool };
const FACTORIES = { gem: gemInsert };

/** The gem's painter and tool installed one by one rather than as a preset. `registerNodeShape` is process-wide,
 *  so the canvas that registers it releases it when it unmounts. */
export function OneByOneGemCanvas({ scene, onToolsCreated }: {
  scene: Scene<unknown, 'default', RectPose>;
  onToolsCreated?: (tools: ToolsApi) => void;
}) {
  useEffect(() => registerNodeShape(gemShape), []);
  return (
    <SceneCanvas
      scene={scene} width={200} height={200}
      features={FEATURES} tools={TOOLS} insertNodeFactories={FACTORIES}
      onToolsCreated={onToolsCreated}
    />
  );
}
```

`@weasel-js/svg` writes the built-in kinds only: give `svgNodesFromKit` a
`leaf` for yours (its README shows one).

## Non-rect poses

Resize, area-select, snap-origin, and the selection overlay are all
rect-driven internally. To make them work for arbitrary `TPose` (path,
polygon, custom blob), supply a `PoseDescriptor<TPose>`:

```ts
export interface PoseDescriptor<TPose, TNode = unknown> {
  getBounds(pose: TPose): FramedRect;                   // geom's box type
  remapBounds(pose: TPose, src: FramedRect, dst: FramedRect): TPose;
  fromBounds(bounds: FramedRect, template: TPose): TPose;
  translate?(pose: TPose, dx: number, dy: number, lead?: TranslateLead<TPose>, landing?: unknown): TPose;
  lerp?(a: TPose, b: TPose, t: number): TPose;          // animation; rect lerp when absent
  axes?(like: TPose): TargetAxes<TPose> | null;         // what an animation moves
  getRotation?(pose: TPose): number;
  supportsRotation?(pose: TPose): boolean;              // false hides the rotation handle
  withRotation?(pose: TPose, rotation: number): TPose;
  withTransform?(pose: TPose, transform: PoseLinear): TPose;
  forNode?(node: TNode): PoseDescriptor<TPose, TNode>;  // specialized to one node's data
}
```

`remapBounds` is one operation that subsumes both single-leaf resize ("set
my AABB to dst") and group resize ("scale me as a leaf inside parent's
src→dst rect") — they're the same affine map.

`fromBounds` builds a pose from a bare box, using `template` for whatever the
box does not carry. Group resize and the container union need it.

Pass the descriptor once, as `<SceneCanvas poseDescriptor={…}>`. It reaches
every built-in action, the selection chrome, picking and area select as the
`poseDescriptor` dep, and supplies the default `pickEvery`, `boundsOf`, the
selection-overlay bounds and the `resize` action's remap. The separate
`geometry={{ pickEvery, boundsOf }}` prop overrides those two directly.

The kit ships:

- `AUTO_POSE_DESCRIPTOR` — the default: rect poses and `Path` poses, chosen per
  call from the pose's shape.
- `RECT_POSE_DESCRIPTOR` — identity for `{x,y,width,height}`, reading and writing an optional `rotation`.
- `pathPoseDescriptor` — implementation for `Path`.

A source matching `origin` probes snaps a pose's origin, read through an
`OriginProjection`, as the grid does on a turned container's lattice. The
default reads rects and `Path`s; a pose that is neither passes its own:

```tsx
import { gridSnapSource } from '@weasel-js/guides';

<SceneCanvas
  snap={{ sources: [gridSnapSource({ spacing: 20 })], originProjection: myOriginProjection }}
  …
/>;
```

Move translates through the same descriptor. It reads the `poseDescriptor` dep
and applies `translate` when the descriptor defines one, otherwise an origin
shift derived from `remapBounds`.

For an end-to-end working demo, see `apps/site/demos/CompoundPathsDemo.tsx`.

## Derived geometry

A node's path can be computed from other nodes' poses instead of authored. An
edge drawn between two boxes is the motivating case: the edge is an ordinary
scene node — it selects, styles, clips, exports and undoes like any other — but
its path is never written, so dragging a box records a move of the box and
nothing else.

Declare the dependencies and the function that reads them:

```ts
import { createScene, type DerivePathFn, type RectPose } from '@weasel-js/core';
import { linePath } from '@weasel-js/geom';
import { solidStroke } from '@weasel-js/paint';

const center = (p: RectPose) => ({ x: p.x + p.width / 2, y: p.y + p.height / 2 });

const connectCenters: DerivePathFn<RectPose> = (_node, [from, to]) =>
  from && to ? linePath(center(from.pose), center(to.pose)) : null;

const scene = createScene<object, 'main', RectPose>({
  systemLayers: [{ id: 'main' }],
  registry: { derivePath: { 'app:connect': connectCenters } },
});

const box = (x: number, y: number) =>
  scene.add({ kind: 'mark', layer: 'main', pose: { x, y, width: 40, height: 40 }, data: {} });
const a = box(0, 0);
const b = box(200, 90);

scene.add({
  kind: 'mark',
  layer: 'main',
  pose: { x: 0, y: 0, width: 0, height: 0 },
  data: { stroke: solidStroke('#1c1c1c', 2) },
  dependsOn: [a, b],
  derivePath: connectCenters,
});
```

The built-in `kit:derived` painter draws whatever `derivePath` returns, reading
`data.fill` and `data.stroke` the way `kit:path` does. The returned path is in
the coordinates the node's pose is stored in — world for a root, as here, or
its container's frame — not the pose's own box: the pose above is a zero-sized
placeholder, and all it still contributes is rotation. A bounds-relative fill
resolves against the derived path's own box.

A derivation that paints several pieces in different paints — the steps of a
blend, copies along a path — returns `pathFromParts([{ path, fill, stroke },
…])`. Picking, bounds and every `dep.path` reader see one path holding every
part's outline; the painter draws each part with its own `fill` and `stroke`,
falling back to the node's `data` where a part names none. The kit's path
effects (`pathEffectNode`: blend, bend along a path, repeat along a path, and
roughen, zigzag and pucker & bloat of one shape) are
built this way. They read a source's outline through its painter, so a scene
holds them only when it registers them: `createScene({ registry:
withPathEffectsRegistry() })`. Without that the actions that make one are
disabled, and a document holding one does not load.

`derivePath` receives each dependency in `dependsOn` order as
`{ node, pose }` — the node itself, and its **effective** pose: its ephemeral
override when it has one, else its own derived pose, else the pose the scene
stores, which is exactly what the render walks paint — expressed in the frame
the deriving node's own pose is stored in, so a dependency inside another
container arrives where it draws. The node comes along
because a connector legitimately reads more than a box: one that thickens with
its endpoint's weight, or routes only to nodes on a given layer, is answering
off `data` and `layer`, and the scene already invalidates on both. A dependency
the scene cannot resolve arrives as `undefined`; returning `null` means
"nothing to draw right now".

`node` and each dependency's `node` carry the scene's own data and layer types:
a `derivePath` on a `Scene<MyData, MyLayer, MyPose>` — or registered in a
`SceneRegistry<MyPose, MyData, MyLayer>` — reads `node.data` typed, without a
cast. `DerivePathFn` and `DerivePoseFn` take the pose, data and layer types in
that order; data and layer default to `unknown` and `string`, for a derivation
that reads neither.

**Serialization carries a registry key, never the function.** `SceneRegistry`
does for `derivePath` what it already does for `clipFromPose`: `toJSON` looks
the function up in `registry.derivePath` and writes `derivePathKey`, throwing if
it has no key, and `loadScene` resolves the key back — **throwing** on a key
the registry does not hold, so a document never loads half-derived. Replaying a
persisted *history* is the lenient path: `kit:add` warns and restores the node
without its `derivePath`, keeping `dependsOn`, so it paints its authored
appearance rather than vanishing.

**Invalidation is pushed by the scene and pulled by the path resolver.** A
pose override mutates its buffer in place rather than replacing the reference —
which is what a drag does — so no reference-keyed memo can observe an endpoint
moving. The scene keeps a reverse index and drops its dependents' pose-keyed
memo slots wherever a dependency's pose can change, transitively, including on
undo. On top of that, `resolveDerivedPath` re-resolves its dependencies on a
memo hit and compares their poses *by value* against the ones the cached path
was drawn from, so a dependency that moved with nothing pushed behind it — a
paint-time `toPose` of your own, say — still re-routes. That pull covers what a
derivation may read of a dependency: its pose, its `data`, its `layer`, and its
path, a pose override's included, where the derivation read it.

`derivePose` has the same pull.

**Deleting a node deletes everything that derives from it**, transitively,
including those nodes' own subtrees, as one undo entry. A dependent is not a
descendant, so `scene.remove` can take nodes anywhere in the tree that the
caller never named — deleting a box takes its edges, and `removeLayer` reaches
nodes on other layers. `scene.removeMany(ids)` does the same for several roots
in one entry, absorbing ids that another root's cascade already covers, which
is what makes it safe to hand a whole selection.

`scene.removalClosure(ids)` answers what that would take, without taking it.
Ask it rather than rebuilding the walk from `dependsOn` and `children`: the
cascade relations live in the scene, and a caller with its own copy is a copy
that goes stale. The built-in Delete uses it twice — to drop selected ids an
earlier op already covers, and to snapshot the whole set so undo brings all of
it back.

`scene.setDependsOn(id, dependsOn)` retargets a node's dependencies as one
undoable step — dragging an existing edge's end onto a different node, or
switching a container between an id list and `'children'`. Order is significant
and declaring what a node already declares records nothing.

Reparenting a node out from under its dependents is legal and intended: the
geometry keeps recomputing across the new frame, because each dependency's pose
reaches `derivePath` carried into the deriving node's frame, wherever the two
sit in the tree.

### Deriving a pose

`derivePose` is the same machinery driving a node's **pose** rather than its
path — same `dependsOn`, same registry-keyed serialization, the
same pushed and pulled invalidation. The difference is reach: a derived path is resolved at paint time
and reaches only the painter, while a derived pose is what the node *is* at, so
it feeds bounds, hit-testing, selection chrome, snapping and layout.

`dependsOn: 'children'` is the second form of the dependency list: "my own
children, in child order", which a fixed id list cannot express because
reparenting would have to maintain it. It is what a container hugging its
contents wants, and a boolean group (`booleanGroupFields`) uses it — its path
and its bounds track its members instead of freezing at the moment it was made.
A plain group made by `groupAction` does not: it is a frame its members' poses
are stored in, so its pose is authored. The kit registers the union function
a boolean group needs under `kit:unionOfChildren`, so a document holding one
round-trips through `toJSON` in any scene.

The two forms differ in lifetime as well as in membership. Deleting a node
deletes everything that names it in `dependsOn`; a container outlives the
children it derives from, because an emptied container is still a container. A container
with nothing left falls back to its authored pose rather than collapsing to a
zero box.

Everything reads a pose through `effectivePose(scene, node)` — override, else
derived, else authored — the render walks,
the pick walk, and the adapters alike. `documentPose` is the same answer minus
the override step, for a reader that must not see an in-flight gesture: an
action capturing the `from` of a transform op. Writing a derived node's pose
still succeeds; it is simply not what anything reads.

`derivePose` may return `null`, meaning "nothing to derive from right now", and
the node falls back to its authored pose. A dependency cycle terminates at
whichever node closes it, answering from its authored pose, and the result is
not cached.

## Custom actions

When no behavior can express what you want — a different commit shape, a
different overlay, a gesture the kit doesn't ship — write an **action**, not a
hook. An action is a static descriptor; you register it and bind a gesture to
it. The gem's tint drags sideways over the selected gems to step their color,
previewing as it goes:

<!-- snippet: tests/consumers/gem-extension/src/tint.ts#tint-action -->
```ts
import { commitOps } from '@weasel-js/core';
import { defineAction, defineTool, resolveParams } from '@weasel-js/routing';
import { isGem, type GemData } from './gem.js';
import * as ops from '@weasel-js/core/ops';

declare module '@weasel-js/routing' {
  interface ActionParamSchema {
    /** How far the pointer travels, in world units, to step to the next color. */
    'gem.tint': { step: number };
  }
}

export const GEM_PALETTE = ['#3a7bd5', '#d53a7b', '#7bd53a', '#d5a13a'] as const;

/** `color` moved `steps` places along {@link GEM_PALETTE}, wrapping; a color off the palette starts from its first. */
export function tintedBy(color: string, steps: number): string {
  const at = Math.max(0, GEM_PALETTE.indexOf(color as (typeof GEM_PALETTE)[number]));
  const n = GEM_PALETTE.length;
  return GEM_PALETTE[(((at + steps) % n) + n) % n]!;
}

/** Dragging sideways over the gems an edit acts on (the selection, on a canvas) steps their color along the palette, previewing as it goes. */
export const tintAction = defineAction({
  id: 'gem.tint',
  label: 'Tint gem',
  requires: ['scene', 'operands', 'applyOps'],
  invoker: {
    timing: 'ongoing',
    start: (ctx, opts) => {
      const step = resolveParams(opts?.params)?.step ?? 24;
      const scene = ctx.deps.scene;
      const gems = new Map<string, GemData>();
      for (const id of ctx.deps.operands?.get() ?? []) {
        const data = scene?.get(id)?.data;
        if (isGem(data)) gems.set(id, data);
      }
      let steps = 0;
      const tinted = (data: GemData): GemData => ({ gem: { ...data.gem, color: tintedBy(data.gem.color, steps) } });
      return {
        kind: 'gem.tint',
        onMove: (m) => { steps = Math.round((m.world.x - ctx.world.x) / step); },
        previewIds: () => (steps === 0 ? null : gems.keys()),
        previewData: (id) => {
          const data = gems.get(id);
          return data ? tinted(data) : null;
        },
        onEnd: (_end, reason) => {
          if (reason === 'cancel' || steps === 0) return;
          const tints = [...gems].map(([id, from]) => ops.setData({ id, from, to: tinted(from) }));
          // The standard commit, through the deps `start` was given: `onMove` and `onEnd` get an empty bag.
          // It goes to the host's `applyOps` when there is one, else straight to the scene.
          commitOps(ctx.deps, tints, 'Tint gem');
        },
      };
    },
  },
});
```

Two things in it are easy to get wrong. A gesture's `onMove` and `onEnd` are
handed an empty deps bag, so the handle commits through the deps `start` got.
And `commitOps`, the commit the kit's own actions use, sends the ops to the
host's `applyOps` when there is one and straight to the scene otherwise, so
`requires` names `applyOps` as well as `scene`: a dep the action reads without
declaring it is refused. The scenario's host gives no `applyOps`.

Then reach it — ambiently via `defaultBinding`, or from a tool, which registers
its `actions` while the canvas has it:

<!-- snippet: tests/consumers/gem-extension/src/tint.ts#tint-tool -->
```ts
export const tintTool = defineTool({
  id: 'tint',
  cursor: 'ew-resize',
  presentation: { label: 'Tint', group: 'edit' },
  actions: [tintAction],
  bindings: [{ spec: { kind: 'drag', target: 'kind:gem:selected' }, actionId: 'gem.tint', opts: { params: { step: 24 } } }],
});
```

What you get for free by doing it this way: the dispatcher owns the
threshold, the gesture id, cancel-on-blur/Escape, and the
`commit`-vs-`cancel` distinction; `previewIds` / `previewPose` /
`previewData` render through the same preview-ghost layer everything else
uses; `overlay()` covers non-ghost chrome; and a palette or toolbar can
start the same gesture with `registry.begin('gem.tint')` without a second
code path.

**Reference implementations** — all under
`packages/editing/src/actions/`:

- `move/action.ts` — the fullest: threshold, multi-id, behavior chain, layout
  reflow, reparent-on-commit.
- `select/areaSelect.ts` — the simplest ongoing action, with `overlay()` rather than
  ghosts (marquee displaces nothing).
- `clone/action.ts` — opts out of the shared pose pipeline and sets
  `previewHidesSource: false` so the original stays put.
- `delete/delete.ts` — a minimal `timing: 'immediate'` one-shot.
- `@weasel-js/hud`'s `src/tool.ts` — a package outside core owning its own
  input, gating each of its bindings on a hit from its `layer:<id>` affordance
  that the widget under it consumes.

## Mounting tools outside `<SceneCanvas>`

For a host that runs weasel's tools in its own React tree — a lab, an embedded
viewport, anything that owns its canvas. `<SceneCanvas>` does two things for a
tool that have nothing to do with painting, and mounting tools yourself means
doing both.

**Register the tool's actions.** `ToolDef.actions` declares them; it does not
register them. `<SceneCanvas>` walks its tools and registers each one as it
mounts. Write that walk yourself:

```tsx
import { useActionsRegistry } from '@weasel-js/routing/react';

const registry = useActionsRegistry();
useEffect(() => {
  if (!registry) return;
  const undo = [...entriesById.values()].flatMap((tool) =>
    (tool.actions ?? []).map((action) => registry.register(action)),
  );
  return () => { for (const u of undo) u(); };
}, [registry, entriesById]);
```

Skip it and the gesture still matches. The dispatcher finds nothing registered
under the id the binding names, prints `weasel dispatcher: binding resolved
actionId "select.pick" which has no registered action`, and falls through to
the next candidate — so the press does nothing, or does whatever was behind it.
That one warning is the whole signal; nothing throws.

Registering from inside the tool hook instead does not work in general:
`useAction` needs an `<ActionsProvider>` above the component that calls it and
returns silently when there is none — with a console warning in a development
build, with nothing at all in a production one. Actions ride on the definition
so that a tool hook stays callable from anywhere.

**Add the selection's own bindings.** The select tool only chooses. Dragging
the selection to move or clone it, and its resize and rotation handles, are the
`always` entries `createSelectionMoveContribution()` and
`createSelectionTransformContribution()` (or `createSelectionResizeContribution()` and
`createSelectionRotateContribution()` for one handle without the other); put them in
the dispatcher's `entriesById` beside your tools (handles first, since a handle
sits over the body it resizes). The 3d lab (`packages/labkit/examples/3d-lab/SolidInstrument.tsx`)
adds the move one.

**Capability eligibility is off until you ask for it.** `select.pick` declares
`eligible: { capability: 'node.select' }`. The dispatcher evaluates that
rule only when it has a rule context to evaluate against — `getRuleCtx` on
`useGestureDispatcher`, which answers with the capabilities the current mode
allows. Leave it unset and every `eligible` rule is skipped and the action
runs; `<SceneCanvas>` leaves it unset too unless it was given `modes`.
Supply one and an action whose capability is missing from that set is dropped
before its `enabled` gate, silently — a rule context that omits
`node.select` is a click that selects nothing. The rule reads that set
and nothing else: not the active tool, not the tool's own `capabilities` list.

A rule context asks for a `zoom` — one number, `1` at native scale, from
`viewZoom(view)` on a 2D surface — rather than for a view, so a host whose
viewport is a camera can supply one. Omit it and `zoomAtLeast` declines.

**Mount the providers around all of it.** `<WeaselProvider>` puts the five the
kit expects — deps, actions, active tool, selection, pointer — in scope in one
wrap; call the tool hooks and `useGestureDispatcher` inside it. That hook
throws without the active-tool and dep registries, so this half of the wiring
announces itself.
