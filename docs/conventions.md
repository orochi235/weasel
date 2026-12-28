 # API conventions

Project-wide API design rules for weasel. Add new entries as patterns
emerge — keep each one short, with a rule and a brief rationale.

## Terminology

- **`d`** — shorthand throughout these docs (and the API, e.g.
  `pathFromD`) for **SVG path data**: the string held by SVG's `d`
  attribute (`"M0 0 L100 0 Z"`). When you see "`d` string" or "a `d`",
  it means SVG path data, not a kit-invented format. See *Compose scenes
  in a terse path language* below for why this is the geometry surface.

## Defaults stay explicitly declarable

Props, attributes, and config fields with default values must still
accept the default being passed explicitly. Don't reject, warn, or
treat `tool="none"` (when `"none"` is the default) as redundant.

**Why.** Explicit declaration is a clarity tool — readers shouldn't
have to know the default to understand intent. It lets demos and
consumers self-document.

**Scope.** Applies to React component props, HTML attributes, and JS
config objects. Does *not* apply to positional function arguments or
anywhere requiring explicit defaults would cause organizational chaos.

## Compose scenes in a terse path language, not builder calls

The path language at the composition boundary is **SVG `d` syntax**,
which the kit parses into a `Path` via `pathFromD(d)`. The kit defines no
path DSL of its own, however small: that would be a new standard for
consumers to learn and for us to document, version, and maintain.

A composer chooses among:

1. **Terse declarative form — SVG `d`.** Declare a shape inline,
   `pathFromD("M0 0 L100 0 L100 100 Z")`, and hand it to a scene/op API.
   Usually the right default.
2. **Imperative builders.** `PathBuilder`, `polygonFromPoints`,
   `rectPath`, `ellipsePath`, `regularPolygonPath`, `starPath`,
   `linePath` remain a first-class choice — sometimes the clearest one.
   For a quick triangle `polygonFromPoints([[0,0],[10,0],[5,10]])` may
   read better than a string, and for *computed* geometry (loops,
   parametric shapes) a builder is the natural fit.
3. **Typed-array `Path` (internal performance form).** The
   `commands: Uint8Array` / `coords: Float32Array` command stream
   (`packages/geom/src/path.ts`) is for the kit's monomorphic hot loops
   and low GC pressure. A consumer can reach for it for power, but is
   never required to construct or read it by hand.

On the read/interchange side, standard formats stay first-class:
`pathToAnchors` / `decomposePath` for friendly reads, `@weasel-js/svg`'s
`parseSvg` / `serializeSvg` for document round-trips.

**Why.** Without a parser, every
consumer hand-assembles `polygonFromPoints([...])` (or worse) at each
call site. A terse declarative form pays the parser
cost once, in the kit, and lets scene composition read as data.

**Status.** `pathFromD(d)` ships from `@weasel-js/geom` (`packages/geom/src/paths/pathFromD.ts`, re-exported by core)
and accepts the full SVG `d` grammar (`M L H V C S Q T A Z`, absolute +
relative, smooth-curve reflection, arc→cubic), lowering it to the stored
`Path`. `@weasel-js/svg`'s document parser imports the same function, so the
`d` coverage is shared.

**Ratified rule: kit APIs speak `Path`; `pathFromD` is the only string
doorway.** Every path-bearing kit parameter takes the typed `Path`
(`PolygonPath | RectPath`) — `ops.setPath`, the boolean ops,
`PathBuilder.fromPath`, `createPathLayer`, the hit-tests, the geometry slot
in a node's `data`. **Do not introduce a `string | Path` (`PathLike`) union
into those signatures.** A `d` string is converted exactly once, at the
boundary, via an explicit `pathFromD(d)` call; the resulting `Path` is what
flows through the kit.

Why:

1. **The surface is homogeneous on `Path`.** There are no string-shaped
   path params; accepting `d` inline would introduce polymorphism where
   none exists.
2. **It can't be made universal.** The kit is generic over `TNode` /
   `TData` and does not own where geometry lives in a consumer's node. An
   inline-`d` convention could only intercept the kit's own typed slots, not
   `node.data`, so strings would work in some places and not others.
3. **Cost.** `pathFromD` parses on each call. An explicit call
   at the boundary parses once and reuses the `Path`; a buried `string | Path`
   invites silent re-parsing in loops / re-inserts, and leaves `onWarn` with
   nowhere clean to go.

**Scope.** Applies to public hooks, ops, and component props that ingest
or emit geometry. Internal kit code uses the typed-array form directly —
this rule governs the consumer boundary, not kit internals.

## Pairs that look duplicated and are not

A duplication audit flags these again each time. Each stays two, for the reason given.

Local- vs world-space bounds, and `nodeAtPoint` vs `pickBest`, are different
questions. Miter apex vs capsule, and butt cap vs half-disc, are a defensible hit
model over shared base geometry. `unionBounds` stays rotation-free beside
`unionAabb` for commit-time actions that write poses back in the unrotated frame.
SVG's `#000000` initial fill is a spec default, not drift.
`sceneToAdapter`'s area walk returns containers where the live marquee dep does not — one flag on the shared
walk, because a bare-adapter consumer has no selection parent-folding to fold
them back in.

In labkit, modes, d3, paint, and ui:
labkit's camera (`labWorldToScreen`, `labZoomAt`, `centerOn`, `clampZoomAbout`) is a
pan/zoom/`yDir` view model, not affine kernel math. labkit's `fitView` anchors at
the origin where `TrialOverview`'s `fitRect` centers with padding. `toShape`
collapses a zero-size axis to 0 where `rectToRect` keeps scale 1, and Plot2D's
`modelToPlot` fails on a zero range where `rectToRect` would silently not scale.
`toDeviceRect` is a y-flip plus device-pixel snap. Badge's `polygonSampler`
parameterizes a polygon by CSS-pixel arc length under the viewBox's anisotropic
scale, and Powerline carries its own normals. paint's `lerpHueDeg` is CSS Color 4
hue interpolation, not angle geometry. CurveEditor's Catmull-Rom and monotone
splines are curves geom does not have, and its bezier easing goes through blits'
`curve()`, as geom's does. The scalar `Math.max(lo, Math.min(hi, v))` clamps
scattered through ui and labkit are not geometry, though geom's `clamp` does the same. d3
and modes do no geometry at all.

## Tolerances, angles and bounds in geometry

An options bag names a curve-flattening tolerance `flattenTolerance`: how far
the chords a curve is cut into may stray from it. `tolerance` is how far a
result may stray from what it stands for: a refit, a resample, a warp, a snap
locus. A function that flattens to produce a fitted result can take both.

Angles are radians measured from +x toward +y, which is clockwise on a y-down
screen. The track family (`arcShape`, `ellipseShape`, `TrackPlace.angle`) is
the stated exception: CSS degrees from 12 o'clock, because what it places is
laid out with CSS rotations. `StrokeNib.angle` turns counterclockwise, as the
measure readout does; whether it should follow the rule is open in
`docs/unruled.md`.

A bounds function given nothing to bound returns `null` (`boundsOfCoords`,
`unionRects`, `boundsOfPaths`, `aabbOfPoints`); one given a path that draws
nothing returns a zero-size box.

## A `number` is finite

A parameter or field typed `number` holds a finite number. Passing `NaN` or an
infinity is the caller's mistake, and the function given one need not notice.

- **Check where a value enters weasel**: a parser, stored prefs, a URL, a text
  field, a message from another frame. Refuse it there or read it as a default,
  with `isFiniteNumber` or `finiteOr` (`@weasel-js/registry`). Code past that
  point does not check again.
- **Arithmetic that makes one from finite input guards itself**: a division by
  a width of 0, a product that overflows. The guard goes where the bad value
  arises, not where it does harm.
- **A field that takes `Infinity` says so in its doc**, with what it means: a
  run that never ends, a cache with no limit. No other field takes it.
- **No branded finite type.** Every `+` and `*` answers a plain `number`, so
  geometry would be casts throughout, and a cast checks nothing.

Checks from before this rule (2026-12-17) stay until their code is next
changed. A disagreement between two of them over `NaN` is not a defect.

## An action's tunable values are its params

Every number an action's result turns on (a tolerance, a strength, a count, a
radius, an angle, an offset) is a leaf of its `params` form, with a label, a
`min` and a `max`, so the last-operation panel can change it after the run. The
leaf's default is the only place the default is written: a tool option, a
slider or a fallback in the invoker reads it from the leaf or from the one
constant the leaf reads. A length measured on screen is keyed `…Px` and carries
`PX_UNIT`; a world length carries no unit; an angle is stored in radians and
shown in degrees. A variant that picks what the action does is not a param, nor
is a reach, a threshold, or anything that only moves the view.
`kitActionParams.test.tsx` in core holds every bundled action to this, and its
allowlist says why each number left outside a form is there.

## Auto and reset mean one thing on every surface

**Auto is opt-in, and it is not the default.** A leaf can be auto only if its schema declares `auto` (an object,
`{}` included); a leaf without it is always pinned, and no surface offers it an Auto toggle (`prefCanAuto`). While
auto, a leaf reads what its owner computes: labkit's `.auto(fn)`, a value the instrument reports, else the leaf's
`auto.value`. It never reads `default`: with none of those it reads `undefined` (`prefAutoValue`), and its control
draws what a field holding nothing draws. `auto.on` starts the leaf auto. Turning Auto on unpins the leaf; turning
it off pins the value it shows; an edit pins. A stored auto mark for a leaf that does not opt in reads as nothing
stored.

**Default** is what a pinned leaf with nothing set reads. A field an object leaf's value omits reads as a leaf
holding nothing reads on that surface: its default in a form, unset over scene nodes unless it is
`absentIsDefault`. **Reset** puts a leaf back as its schema starts it
(`prefResetOf`): auto where it says `auto.on`, otherwise pinned at `default`. A surface that keeps no auto state,
such as `SelectionPanel` over scene nodes, resets to `default` (`prefStoredReset`). Every row that edits a leaf offers `ResetControl` (`@weasel-js/ui/components/Properties`) while
`prefIsAtReset` says the leaf differs, taking it away once an edit or an undo puts the leaf back and leaving focus on
the leaf's control if the button had it. A leaf whose default is `undefined` goes back to it by hand: text by being
emptied, a checkbox by stepping past off, which stays a value of its own, and a clearable number or enum as it always
does. The heading of a group or section that says `resettable` offers one for
everything under it (`prefResets`), which stays, disabled, while nothing there differs, and then leaves focus on the
heading's control or the group's first. A prefs store, `PrefsForm`, `PrefsDialog`, `SelectionPanel`, labkit's
`ControlPanel` and the theme editor all go through these: each surface reads its leaves through a `PrefsSource`
(`@weasel-js/prefs`, handed to React leaves by ui's `<PrefsSource>`), and a reset is the `resetPlan` over it, which leaves out readouts and
leaves an `enableIf` disables. A surface never writes its own reading of either word, and never draws a second reset
control.

## Factories are `create…`

A function that builds and returns a fresh object, store or descriptor is `create…`: `createDispatcher`,
`createEmitter`, `createResizeAction`. A React hook that builds one for the life of a component is `use…`, and
a pair keeps the same stem (`createGroupEntryContribution`, `useGroupEntryContribution`). `make…` names nothing
public; an action named for what it does keeps its verb (`makeBooleanGroupAction` makes a boolean group).

## An options bag is named `*Options`

The type of a function's or a factory's trailing settings object ends in
`Options` (`CreatePathLayerOptions`, `PageEditOptions`), never `Opts`,
`Config` or `Params`. A type that is not a settings bag — a `Spec` a node or
layer is built from, a `Props` a component takes, an op's `Args` — keeps its
own suffix.

## A layer factory is named `create*Layer`

A function that builds a `RenderLayer` is `create<What>Layer`
(`createPathLayer`, `createPagesLayer`). One that takes a layer and returns
it changed is named for what it does to it (`gateLayer`,
`composeAffordanceLayer`).

## Preset names

A ready-made `FeaturePreset` is a constant named `xPreset` inside its package
(`reorderPreset`, `poisePreset`), published under its short name on the package's
`/presets` entry, never on its main one: `@weasel-js/editing/presets` exports
`reorder`, `@weasel-js/path-tools/presets` exports `poise`, and a consumer reads them
through a namespace (`import * as presets from '@weasel-js/editing/presets'`, then
`presets.reorder`; another package's namespace is named for it, as `pathTools.poise`).
A function that builds one from options is `createXPreset` (`createPoisePreset`,
`createGridPreset`) and stays on the main entry.

## Stores notify through `createEmitter`

A store keeps its subscribers in `createEmitter()` from `@weasel-js/registry`,
not a `Set` of its own. The emitter calls the listeners held when the notify
began, skips one unsubscribed before its turn, and logs a listener that throws
instead of letting it stop the rest. Listeners filed by key (per trial, per id)
go in `createKeyedEmitter()`, whose unsubscribe never removes a later
subscription to the same key. `npm run check:listener-sets` fails on a `Set` of
functions, built or declared, and on a `Map` keeping an array of them per key;
a collection of callbacks that are not subscribers goes on its allowlist with
the reason.

A part each owner gets once, made on its first read and the same on every read after, goes through
`createPart(make)` from registry, never a module-level `WeakMap` read and written by hand (2026-11-17). Its reader
is a query, so it keeps a query name (`transportHoldOf`). `make` takes the owner alone: a part that also turns on
another argument, a cache that is invalidated, or one that is read without being made is not a part, and keeps its
own map.

Equality goes through registry too: `deepEqual` for plain data, never
`JSON.stringify` (which is key-order sensitive and drops `undefined` keys), and
`sameList` for two lists in order.

## A registration releases only itself

Whatever registers, subscribes, or holds returns a release that ends that one call and no other, however many owners
hand in the same value, and calling it twice does nothing. Something kept while anyone needs it goes in `createHolds()`
from registry rather than a `Set` or a hand-written count. One slot that the newest of several owners holds goes in
`createClaims()`, which a component claims through `useClaim` (`@weasel-js/react`), and one attribute several owners set
on an element goes through `claimAttribute` there. A registry that keeps a value per
entry compares an object made by the call. `weasel/release-own-hold` reports a release that deletes its function's own
argument, or filters it out of a list. It cannot see a release that compares the registered *value* (`if (m.get(id) === send)`), which has the same fault.

## Bundling registry

A package that depends on no other weasel package (geom, paint, audio) still calls registry's helpers the way
every other package does, so how a cache or a key read is written never turns on what a package depends on
(2026-11-17). It lists `@weasel-js/registry` as a `devDependency` and sets `inlineRegistry: true` in its tsup
preset, which inlines the parts it uses; its manifest keeps no weasel dependency, and it keeps its standalone
badge. Registry is the only package inlined this way: its code holds no state that two copies would have to
share, which is what made ui's bundled react-aria provider break dialogs (`check:bundled-deps`). The exception
is `MIXED`, a symbol a second copy would mint afresh, so an inlining package never uses it. A registry type
never appears in an inlining package's exported types.

## A widget finds its own parts

A component that can hold another of its kind, through a child, a label or a renderer, finds its parts with
`ownMatches`, `ownClosest` and `instanceRootOf` (`@weasel-js/gestures`) and an attribute on its root, never with a bare
`querySelectorAll` or `closest`. Its test renders it inside itself with equal ids and indexes, and checks that each
one's keys, drags and focus touch only its own parts.

## Input and focus come from the element's own document

A component can be drawn in a popout or a shadow root, so it listens on `el.ownerDocument` or its window, and reads
focus from `el.getRootNode()`, never from the ambient `document` or `window`. Code that needs only the end of a press
calls `onPointerEnd` (`@weasel-js/gestures`), which hears that press's own pointer. Lint reports an ambient focus read or
input listener in the packages that draw DOM, and a bare `pointerup` or `pointercancel` listener anywhere shipped
(`scripts/eslint/ambient-input.mjs`, `raw-pointer-end.mjs`); neither sees an event type held in a variable.

## Kit settings

A timing, threshold, target size or rate that a user would set once for
every component is a kit setting, not a module constant alone. The constant
stays, as the only definition of the default; the component reads
`useKitSetting('<area>.<leaf>') ?? CONSTANT`, and code outside React reads
`get(path)` from `useKitSettings()` (the canvas publishes that store as the
`kitSettings` dep) at the moment it needs the value; a gesture behavior or
snap strategy finds that store on its `GestureContext` as `kitSettings`. A
component's own prop still wins over a provider.

To add one: add a leaf to the package's `*KitSettingsSchema` whose default
imports the constant, and read it as above. The schema is the only
declaration: the package's `kitSettings.ts` types its area as
`PrefValuesOf<typeof schema>` and augments `KitSettings` from
`@weasel-js/react` with it (`targets` leaves go on `KitTargetSettings`, which
several packages add to), so no interface is written by hand. A leaf's
`description` is its documentation and the settings page's help text both.
Each schema group has a test that its defaults equal the constants.

## Feature settings

A feature's own settings — what a user turns on or tunes for one feature, as
the page grid's shown, snapping and pitch — are a prefs group the feature
exports (`pageGridSchema`), and its options type is
`PrefValuesOf<typeof schema>` plus whatever cannot be a pref: the page, a
color derived elsewhere, a callback. The values come in as an argument, not
from a provider: an app mounts the group in its own schema and passes it with
`usePrefGroup` (`usePageGrid({ ...grid, page, background })`), so two
instances can differ and one subtree can serve every instance. Kit settings
stay ambient because they tune every component at once.

A feature group's leaves gate each other with tests read from their own group
(`{ from: 'group', path: 'on' }`), never from the schema root, so the group
stays a constant that mounts anywhere.

A numeric limit the code depends on — renderer slack, animator retiming, a
budget, a dev tool's timeout — stays a constant: listing it as a setting
says changing it is supported.

## Every public export is documented and nameable

`npm run audit:jsdoc` must report zero undocumented exports and no
`@internal` symbol on a consumer entry, and CI fails on either
(`audit:jsdoc -- --check`); `npx typedoc` must report no
warnings, and its usual one is a documented export referencing a type the
barrel does not export. Run both before adding an export. Export the
referenced type rather than listing it in the package's
`typedoc.config.mjs` under `intentionallyNotExported`.

An options bag a function or hook takes is named `<Name>Options` (`LayoutRunsOptions`,
`UseTextEditOptions`), never `<Name>Opts` (2026-11-12).

Test-only reset hooks go on the package's `test-seams` entry; types a sibling
package fills across the boundary go on an `internal` entry
(`@weasel-js/routing/internal`). Neither is public API, and the audit treats an
`@internal` symbol there as placed rather than leaked.

## Component prop names

A kit component's props use the DOM's and React Aria's names where one exists
(2026-11-12):

- **Accessible name**: a component takes `'aria-label'`, as the element it
  renders does. A field of a data object describing one row or segment
  (`SegmentedBarItem`, `DetentItem`) is `ariaLabel`, since a quoted key in every
  item literal buys nothing.
- **Off and current**: every kit component, and every row shape it defines
  (`ListOption`, `PropertyOption`, `@weasel-js/menu`'s entries), says
  `disabled`, `readOnly` and `current`, with `disabledReason` and
  `readOnlyReason` beside them (2026-11-13). A wrapper translates React Aria's
  `isDisabled` and `isReadOnly` once, at its boundary (`Disabled/racHold.ts`),
  and never exposes them. React Aria's `isSelected` stays.
- **Other state**: the same goes for `open`, `invalid`, `required`, `loading`,
  and `indeterminate` (2026-11-15), never React Aria's `isOpen`, `isInvalid`,
  `isRequired`, `isLoading`, or `isIndeterminate`. A field's `invalid` and
  `required` become React Aria's through `useRacField` (`Field/racField.ts`);
  an overlay hands its `open` on as `isOpen` where it renders React Aria's.
  `defaultOpen` and `onOpenChange` keep their names. A predicate over rows,
  like a tree shape's `isOpen(row)`, is a question rather than a prop and keeps
  its `is`.
- **Disabled and read-only scopes**: a component that is or holds a control
  takes `DisableableProps` (and `ReadOnlyProps` where it holds a value). On a
  container they are sugar for wrapping its content in `<Disabled>` or
  `<ReadOnly>`, through `holdScope`; a control reads them through
  `useDisabled`, `useReadOnly` or `useControlAccess`. The merge rule is
  `@weasel-js/ui-logic`'s `nestHold`: any enclosing scope that is on holds
  everything inside it, an inner `false` adds nothing, the nearest reason
  wins, and disabled beats read-only. A control held with no reason is
  natively disabled; one held for a reason stays focusable, arrow keys included, refuses changes,
  and says why in its tooltip and description. It still says it is disabled: a React Aria
  control disabled for a reason runs as React Aria's read-only, so the element that takes focus
  (a group, for radios) also says `aria-disabled`, from `useRacHold`'s `focus` (2026-12-23). A control calls its callbacks
  through its hold (`callbacks` from `useControlHold` or `useNativeHold`, or
  `useHeldCallbacks`), which refuses every `on…` prop not named as a look or
  as free, and still ends an edit the hold cuts off with its cancel; a check of
  its own is only for an input that would move focus, a draft or uncontrolled
  state. A mark that offers an edit takes its cursor as
  `var(--_held-cursor, grab)`, from `Disabled/held.css`. Tabs and disclosures move
  between views, so they read no scope.
- **Controlled pairs**: a held value `x` reports through `onXChange`
  (`collapsedIds`/`onCollapsedChange`, `window`/`onWindowChange`). A selection
  reports through `onSelectionChange`, as React Aria's does, whatever its prop
  is called. `onSelect` is left for a pick that is not a held selection, such
  as a row clicked with how it was clicked. A modal surface is held by
  `open`/`onOpenChange`, as `Dialog` is.
- **Live and committed**: a value edited continuously reports through
  `onInput`, `onChange` and `onCancel`, as "Edit callbacks" below defines them.

## Edit callbacks

Every kit control that edits a value continuously — a slider, a curve editor and its layers, a gradient, mesh or
band editor, a timeline, a color or paint field, a typed number or text field, a sweep across a selection's segments
(ui-input's `SelectionEdit`, under `SegmentedBar`, `ToggleChips` and `CheckboxGroup`) — reports an edit through the same
three callbacks, with the same meaning whatever else is passed (2026-11-14). A control's docs say what counts as
one edit there (a drag, a key step, a typed entry) and point here for the rest.

| Callback | Means | Fires |
|---|---|---|
| `onInput(next)` | a value to preview | any number of times while an edit runs; never an undo step |
| `onChange(next)` | the edit is finished | once per edit, with its final value; never for a canceled edit, nor for one that changed nothing |
| `onCancel()` | the edit was abandoned | once, after the preview is put back; no `onChange` follows |

- **One edit, one commit.** A drag commits once at its release; a key step, a click that inserts or deletes, and an
  undo or redo inside the control are each an edit of their own and commit once. A press released without
  changing anything commits nothing.
- **Commit-only callers pass `onChange` alone.** Given no `onInput`, the control draws the edit in progress
  itself and drops that draft when the edit ends. Given `onInput`, the caller owns the preview: the control
  draws `value`, so a caller that wants the drag to show writes `onInput`'s value back. A caller that only
  follows live values passes `onInput` and, where it wants the last one too, the same handler as `onChange`.
- **Cancellation**: Escape during a pointer drag, a canceled or lost pointer, an unmount mid-drag, and Escape
  or unreadable text in a typed field. Before `onCancel`, a control that sent anything to `onInput` sends it
  the value the edit began from, so a caller previewing into its own state is already back where it was;
  `onCancel` is for a caller that opened something on `onInput` (a transaction, an overlay) to close it. A
  control with no single value to go back to (a mixed field) sends `onCancel` alone. No control has to hold a
  draft to cancel: the value it began from is its `value` prop at the edit's start.
- **The caller's value wins.** Outside an edit the control draws `value` as given, so a caller that clamps,
  rounds or declines what it was handed writes back the value it kept and the control shows that. Where
  `onChange` returns a value (`ColorField`, `PaintInput`), it is the one the caller applied.
- **Other names keep the meanings.** A control whose value has its own name pairs `on<X>Input` with
  `on<X>Change` (`ZoomControl`'s `onZoomInput`/`onZoomChange`, `BandEditor`'s `onRangeInput`/`onRangeChange`), and
  one whose element owns `onInput`, `onChange` and `onCancel` as events says `onValue…` (`InlineRange`),
  and a curve layer's `onChange` also takes the state the edit began from. Callbacks that report a pick or an
  event rather than an edit (`onSelect`, `onSeek`) are outside this protocol.

### How each ending reports

"Sent" means the edit has sent something to `onInput`. "Drafted" means it has only been drawn by the control, as for
a caller with no `onInput`. Callbacks fire left to right (2026-12-15).

| Ending | Nothing input yet | Sent | Drafted only |
|---|---|---|---|
| Release, value changed | – | `onInput(release point)` if it differs from the last, `onChange(final)` | `onChange(final)` |
| Release where it began | nothing | `onInput(from)`, `onCancel()` | `onCancel()` |
| Escape (the key goes no further) | nothing | `onInput(from)`, `onCancel()` | `onCancel()` |
| `pointercancel`, capture taken by another element, a new press on the same pointer, window blur | nothing | as Escape | as Escape |
| Release the document never saw | nothing | as a release, at the move that showed it | as a release |
| Focus leaves, during a drag | – | nothing; the drag goes on | nothing |
| Focus leaves, while typing | nothing | commits, as a release | commits |
| Disabled or read-only | nothing | as Escape, after that render | as Escape |
| Pressed while disabled or read-only, or with no edit callbacks | nothing; Escape goes on | – | – |
| Owner changed | nothing | as Escape, to the old owner's callbacks | as Escape |
| Target removed from the value | nothing | `onCancel()` alone | `onCancel()` |
| Unmount, or the drag's row no longer drawn | nothing | as Escape | as Escape |
| Second pointer | ignored | ignored | ignored |
| Key edit during a drag | refused, default prevented | same | same |

Capture lost with no other element taking it is no ending of its own: Chrome lets a pointer's implicit capture go just
before its `pointerup`, so the release ends the drag. A press only edits from the primary button, and a press that opens
the context menu (Ctrl-click on a Mac) is none at all. A press that is held partway through, or canceled while the
browser drags on, edits nothing until its release, whatever happens to the hold before then (2026-12-23).

A mixed value sends `onCancel()` alone, and an edit that ends where it began is still a change to it: a click that
leaves the thumb where it is, or a value key that cannot move it, commits the drawn value (2026-12-23). An edit changes only its own part of the value, so a change the owner makes to
the rest during a drag is in everything sent after it, the putback included.

`createControlEdits` (`@weasel-js/ui-input`) keeps this table for whatever drives the edit, and `useControlEdits`
(`packages/ui/src/useControlEdits.ts`) is it for a controlled control. A new control is written on it and runs
`describeEditProtocol` (`packages/ui/src/testing/describeEditProtocol.fixtures.tsx`), which tests every row it has a
gesture for. A pointer drives an edit through `editRun`, a run of `useControlDrags` (`@weasel-js/routing`), which places the
release point only where the pointer has moved since it was last placed. `TimeRuler` and `SpanStrip` report seeks, so they take the
driver and not this table: `SpanStrip` goes back where it began on any cancel, and `TimeRuler` on Escape alone.
`packages/ui/docs/concepts.md` ("Input") lists the drags in `ui` that stay off the driver. A HUD widget holds its `Edit` with no React, driven from its own
`onPointer`, and runs the table through `describeHudEdits` (`packages/hud/src/hudEdits.fixture.tsx`).

`openPointerSession`'s `escape` option (and `useHandleDrag`'s) is the Escape rule for a drag.
`useActionEdit(actionId, toParams, value)` (`@weasel-js/ui/components/ActionEdit`) hands back the three callbacks
running an ongoing action and the value to draw, so a drag is one run and one undo step, and a key step a run of its
own (2026-11-15).

## A primitive over one native element takes that element's props

A ui component that is a thin wrapper over one native interactive element
(`Button`, `ActionButton`, `CycleButton`, `Disclosure`, `SwatchButton`) takes
that element's props, so it composes as a disclosure trigger, a member of a
composite widget, or a form submitter with the standard DOM props (2026-11-14):

- **Props**: derive them from the element (`ButtonHTMLAttributes<HTMLButtonElement>`)
  plus `DataAttributes`, and `Omit` only the attributes the component writes
  itself (`aria-pressed` under `pressed`, `aria-label` under a required
  `label`) or that mean something else on it (`ActionButton`'s `form` is
  where it is drawn). Name each omitted key in a type with a doc comment, so
  the reason is beside it. An icon-only control still requires
  `'aria-label'`.
- **Forwarding**: spread the rest onto the element first and write the owned
  attributes after it; `className` joins the component's own, `style` merges
  over its appearance, and `ref` forwards to the element.
- **Handlers**: compose a caller's handler with the component's own through
  `composeHandler` (`packages/ui/src/nativeProps.ts`). The caller's runs first,
  and one that calls `preventDefault()` skips the component's, so a caller can
  veto a toggle or a cycle without replacing it.
- **Disabled**: the hold policy above wins over a forwarded handler. Held with
  no reason the element is natively `disabled`; held for a reason
  (`ButtonTooltip`) it drops every press handler, so it neither fires nor
  submits, and keeps its focus, hover and key handlers, so it keeps its place
  in a roving focus.

## Story titles

A ui story is titled for the folder it sits in: `ui/<folder>` in a file named for the folder, or `ui/<folder>/<export>`
in a file named for a name the folder's `index.ts` exports. An aspect goes after a dot (`Slider.detents.stories.tsx`),
and a `lab/` story takes its folder's title. `ui/Foundations` is the token overview alone; a category is a tag, never a
title segment. `npm run check:forge-titles` holds every story to it (2026-11-14).

## Design tokens

`--wzl-*` tokens are generated. Edit `packages/theme/themes/<theme>.json`
(a theme definition) and run `npm run gen:tokens -w @weasel-js/theme`; never edit
`packages/theme/src/generated/`. A determinism test fails CI if the committed
output doesn't match what the generator produces from the source.

Token names are the definition's keys — `fg-muted` becomes `--wzl-fg-muted`, and
a reference in a pin's value is written `{fg-muted}`, while a semantic's `ref`
names the token bare (`"ref": "gray-800"`). A value that differs per axis is written
`{ by: 'mode', dark: …, light: … }`; an `alpha` on a reference emits
`color-mix()` in CSS and a computed `rgba()` in JS.

Text emphasis is relative. `--wzl-fg-muted` and `--wzl-fg-subtle` are
`rgb(from currentColor r g b / <alpha>)`, so they step down from whatever text
color is in effect — on an accent fill, a raised row, or a sunken rail alike —
and muted text nested in muted text stays one step down rather than compounding.
In `color` the base is the parent's text color; in any other property
(`border-color`, `fill`, `background`) it is the element's own `color`, so an
element that never sets one steps down from the UA's `buttontext` or
`fieldtext`. Give such an element `color: inherit`, and reach for `--wzl-fg` at
an alpha where the base must not follow the element (a slider thumb carrying
inverse text).

An accent fill is the exception: there the general alphas fall below 4.5:1. A
rule that sets `color: var(--wzl-fg-on-accent)` also sets `--wzl-fg-muted:
var(--wzl-fg-muted-on-accent)` and `--wzl-fg-subtle: var(--wzl-fg-subtle-on-accent)`,
and `npm run check:on-accent` fails on one that doesn't. In dark mode that pair is
0.98 and 0.96, so on the accent the steps all but disappear: legibility won over
hierarchy.

A disabled control fades, and a fade alone reads like subtle text at the same
alpha. So the rule that fades it also sets `filter: var(--wzl-disabled-filter)`,
which desaturates it onto the neutral ramp (ruled 2026-11-07), and
`npm run check:disabled` fails on a disabled-state rule that sets an opacity
below 1 without it. A dimmed class that stands for a disabled state carries
"disabled" in its name, so the check can see it.

### Sizing

Sizes are baked px, never `calc()` against a root variable. `tokenPx()` is how a
size reaches drawing code — SVG geometry attributes, canvas, WebGL — and it
parses a plain px length, throwing rather than guessing. A `calc()` token would
have no number for it to read. The same reason rules out `rem`: text that scales
inside boxes that don't is worse than neither scaling.

Scaling is therefore a **theme axis**, not arithmetic. `density` —
`compact` / `comfortable` / `roomy` — varies `seeds.ui-base`, which the
`font-size` scale derives its whole ramp from, along with `control-h` and
`tb-height`. Set it with `applyTheme(el, theme, { density })`, which stamps
`data-wzl-density` and publishes the matching block. `tokenPx(name, resolved)`
follows, because `resolveTheme` resolves at a selection.

The type ramp uses `factors` rather than a `ratio`: its small end is compressed
on purpose, because chrome text stops being legible before a geometric ramp
stops shrinking.

Spacing is the `space-1` … `space-8` ladder, 2px rungs. `space-xs/sm/md/lg` are
aliases for rungs 2/4/6/8. It does not vary by density — the rungs are finer
than any density factor could resolve without rounding two of them onto the same
pixel. `npm run check:spacing` fails on a `gap`/`padding`/`margin` px literal that
has a rung, in any package or app stylesheet. Core, which draws on a page that
may load no theme, writes the rung with its px as the fallback; it is the one
package `check:token-reads` lets do that.

Control heights are four ranks, `control-h-xs` / `-sm` / `control-h` /
`tb-height` — 22/24/28/32 at `comfortable`. A control box sizes itself from one
of them, never from a literal: a literal is what left `Button` at 24px in every
density while its label grew. `npm run check:controls` fails on a
`height`/`min-height`/`block-size` literal in `packages/ui/src` that equals a
rank.

What deliberately does *not* follow density: icons and drawn glyphs (a chevron,
a checkmark, a switch track), slider tracks and thumbs, and handles — those have
their own tokens or are artwork. Scaling them with the type ramp makes them
blurry rather than bigger.

#### Three sizing axes

Each axis has its own words, and none of them borrows another's (2026-11-14):

| Axis | Set with | Values | What it moves |
|---|---|---|---|
| Theme density | `applyTheme(el, theme, { density })` | `compact` / `comfortable` / `roomy` | the pixels behind every token: the type ramp and each control-height rank |
| Control size | a control's `size`, `<ControlSizeScope size>`, or a container's `size` | `sm` / `md` | which rank a control stands at: `sm` is `control-h-sm` and `font-size-sm`, `md` is `control-h` and `font-size`. A `Button` also takes `xs`, `control-h-xs` and `font-size-sm`, for dense chrome such as a title bar; no other control has a design at that rank, so no scope sets it |
| Property spacing | `spacing` on any `Properties` container | `tight` / `normal` / `loose` | a property panel's gaps and padding, and the height of the fields in its rows |

Property spacing is its own axis rather than either of the others: it lays out
one panel and can differ between an outer panel and a group inside it, which a
theme-wide axis cannot, and it moves gaps and padding, which a control's size
does not.

A control's height is settled in this order, first answer wins:

1. its own `size`;
2. the nearest `ControlSizeScope`, which a container's `size` sets over what it holds (`Bar`, `ToolGroup`, `ToolOptionsBar`, `ToolRail`, `ActionBar`);
3. for `Input`, `TextArea`, `Select`, `NumberField` and `UnitField`, the height the container gives fields (`--wzl-field-h`: a `PropertyList`'s spacing, a `Bar`'s line), else `control-h`; for a button or segmented bar, its own default size (`md`, or `sm` for `CycleButton`).

Theme density sits under all three: it never picks a size, it sets how many
pixels each size is. So `size="sm"` buttons, selects, text and numeric fields
in one row stand at one height in every density, and a compact toolbar is
`<Bar size="sm">` with no per-control sizing. A `TextArea`'s height is its
`rows`; its size sets only its type.

### Gloss

`--wzl-gloss` is how much Aqua glass a boxed `Button` and a selected segment of
a `SegmentedBar` wear, from 0 to 1. The default theme
sets 0: a flat accent fill, and for a secondary button the raised surface inside
a 1px `--wzl-border-strong` line. At 1 they draw the ramp, the specular gloss,
the rim, and the drop shadow. A theme turns the glass on by setting the token,
and so does any ancestor that declares it. Each rule lays its flat fill over the
ramp and fades the fill out as the gloss and shadows fade in, so a control that
draws the ramp reads the token for every part of it.

### Shading

A shadow that lifts a surface off what is under it is a token: `--wzl-shadow`, which is
darker than any surface in either mode, and the `--wzl-bevel-*` hooks a theme draws its
relief with.

Shading that is part of one control's own artwork is black or white at an alpha, written
where it is drawn: `Badge`'s bevel fills and text shadow, the default colors of its `Metal`
and `Sunbeams` effects, the `Slider` thumb's shadows, the segmented track's well, and the
glass ramp's gloss, rim, and drop shadows in `Button` and the selected segment. It is light
falling on a shape, not a color of the theme. A highlight is white and a shade is black
whichever mode is in effect, and both composite over any fill, where a token would be a
color that follows the mode and turns a highlight into a shade. A theme tunes how much of
it shows, with `--wzl-gloss`, `--btn-*`, and the bevel hooks, and never what color it is.

### Layers

Anything that draws over the page takes its `z-index` from the `--wzl-z-*`
ladder, so a consumer who retunes a rung moves every layer on it:

| Rung | Value | Holds |
|---|---|---|
| `--wzl-z-toolbar` | 10 | chrome pinned over a workspace |
| `--wzl-z-overlay` | 20 | a panel or readout floating over the chrome |
| `--wzl-z-hud` | 900 | core's debug HUDs |
| `--wzl-z-modal` | 1000 | `Dialog`, labkit's lightbox |
| `--wzl-z-toast` | 1100 | toasts |
| `--wzl-z-popover` | 1200 | `Tooltip`, `Callout` |
| `--wzl-z-drag` | 10000 | drag ghosts |

Core reads its rungs with a fallback (`var(--wzl-z-hud, 900)`), since it draws
on a page that may load no theme. A small literal that orders siblings inside one stacking
context is fine. `npm run check:layers` fails on a `z-index` literal, in a
stylesheet or in script, at or above the lowest rung.

### Panel labels

Labels on the params surfaces — `PropertyPanel`, `Prefs`, `SelectionPanel` and
labkit's `ControlPanel` — take their size, case, tracking, alignment and width
from custom properties. Set any of them on an ancestor and every label beneath
follows; nothing needs outranking, because no rule declares them — each label
reads its default as a `var()` fallback.

| Property | Default | Reaches |
|---|---|---|
| `--wzl-params-text-size` | `--wzl-font-size-sm` | row labels, and every value in the row |
| `--wzl-params-label-case` | `uppercase` | every label and title |
| `--wzl-params-label-tracking` | `--wzl-tracking-wide` on rows, `-wider` on titles | every label and title |
| `--wzl-params-label-align` | `start` | row labels |
| `--wzl-params-label-width` | `auto` | row labels beside their control |

Alignment does nothing until a width gives the label room: at `auto` a label is
exactly as wide as its text. Give a panel a width and its labels form one
column. A stacked row with a readout on its label line keeps the label at the
start whatever the alignment, because the readout holds the end.

A row's label and its value are set at one size, and `--wzl-params-text-size`
is the only place that size comes from. A row sets `--wzl-field-font-size` from
it, and every control that draws text — a field's frame, a select, a radio, a
segmented bar, a button — reads that hook before its own size, so a value
cannot differ from its label wherever it is drawn. Left unset, the size follows
the type scale's `--wzl-font-size-sm`, which density and theme move. A mark
smaller than the value on purpose — a unit, a stepper's glyph, an adornment, a
hint — carries `data-wzl-subordinate`, and the browser tests that hold the rule
(`paramsTextSize.browser.test.tsx` in ui, `ControlPanel.textSize.browser.test.tsx`
in labkit) skip it by that attribute.

`DetailList`, the read-only label/value list, reads all five too: its label
column is `--wzl-params-label-width` wide, so one declaration lines its labels
up with a property panel's inline rows. A lab's measurements, set as a
`DetailList` with `values="figures"`, line up with its `ControlPanel` the same way.

Custom properties are the mechanism because they inherit across the CSS-module
boundary: labkit's Less cannot name `PropertyPanel`'s label class.
`npm run check:labels` fails on a label in
those surfaces that sets its size, case or tracking any other way.

### Groups on the params surfaces

The structure of a schema's groups is shared: every surface keeps a nested group where the
schema puts it, with its `as`, and asks `prefTabRuns` (`@weasel-js/prefs`) which neighboring
`tab` groups share a strip, so a tab with no row to draw is left out everywhere. How a group is
drawn is each surface's own: labkit draws `panel` and `section` compactly, while ui's
`PrefsForm` and `PrefsPane` box a panel and head a section (ruled 2026-10-30, from a side-by-side
render). An open tab shows its group's description and its reset above its rows, since the strip
holds only its name.

### Numeric text

Figures read as values — readouts, counters, number inputs, a column of
numbers, axis ticks — are set in equal-width digits. Oswald has no tabular
figures, so `tabular-nums` alone aligns nothing; the numeric face
(`--wzl-font-numeric`, Oswald's digits re-spaced to one width) is what does.
Both declarations live in one class, `.numeric` in
`@weasel-js/theme/numeric.module.css`, and everything takes it from there:

| Where | How |
|---|---|
| a CSS module, single-class rule | `composes: numeric from '@weasel-js/theme/numeric.module.css';` |
| Less (labkit) | `.numeric();` — `styles.less` imports the module as a reference |
| a global stylesheet or TSX | `import num from '@weasel-js/theme/numeric.module.css'`, then `num.numeric` on the element |
| a table | `DataGrid` column `numeric: true`; `DetailList values="figures"` |

`NumberField` and `UnitField` carry it on their frame, so a number input needs
nothing. A rule that takes the helper must not also set `font`, `font-family`
or `font-variant-numeric`: the composed class is declared first, so any of them
replaces it — split a `font:` shorthand into longhands. Prose that happens to
hold a number stays proportional, and code or hex stays in the mono face.
`npm run check:numeric` fails on `tabular-nums` or a read of the token anywhere
else, and on a font property beside the helper.

### Highlighted items

A row or item marked for attention — live, current — rather than picked is drawn as a highlight: filled in the
secondary color, in inverse ink, and set one step of 100 over the text's own weight, since a light face reads thin
on a fill. CSS cannot add to an inherited weight: an app that sets its text off the theme's normal weight sets
`--wzl-highlight-from` to that weight beside it. `.highlight` in `@weasel-js/theme/highlight.module.css` is that definition; compose it
(`composes: highlight from '@weasel-js/theme/highlight.module.css';`). Where the element's children paint the fill, as
table cells that round their row's ends do, compose `.highlightWeight` on the element and fill the children in
`--wzl-secondary`. A selection keeps its own look.

### Font families

A component takes its font family from its container. One that sets the UI or body face on
itself replaces whatever face its consumer chose, so only these set a family:

| Where | What it sets |
|---|---|
| a theme or page root (`:root`, `html`, `body`, `#root`, labkit's `.lk-root`, and in `fonts.css` a themed subtree's root or an element stamping a built-in axis) | any face |
| a control the user agent gives its own face (`button`, `input`, `select`, `textarea`, `math`) | `inherit` |
| a role: code; ids and readouts; headings; a stance's title; figures | its token: `--wzl-font-code`, `--wzl-font-mono`, `--wzl-font-display`, a `*-title-font`, the numeric module |
| a documented exception | listed with its reason in `ALLOWED` in `scripts/check-fonts.ts` |

A consumer retargets a role by setting its token, so the choice stays theirs. Code that measures text for a
component reads the family through `envFamily` (`@weasel-js/ui-logic`), which a DOM element answers with the face
it inherited, so a measure matches what the browser draws. A stance surface
whose title takes the body's face leaves its `title-font` slot `UNSET`, so the title inherits.
An app has no consumer, so its own stylesheets may set the base faces, but a family written out
still goes through a token. `npm run check:fonts` holds stylesheets to this, and a kit component's inline `fontFamily`
written as a string literal, and
`packages/ui/src/fontCascade.browser.test.tsx` renders every story of ui and labkit inside a
container with a face of its own and fails on text in any other.

### Appearance props

Four props decide how a component looks, and each is a hint: a component decides
what it draws from it, and one that draws nothing from an axis still accepts it.
Decided 2026-10-23, replacing `status`, the old `tone` prop, Toast's `tone`,
labkit Toolbar's `variant: 'danger'`, and Button's `primary`/`secondary`.

| Prop | Says | Values | Cascades |
|---|---|---|---|
| `stance` | the angle it comes from | `clarify`, `aside`, `advanced`, `debug`, `preview`, `confirm`, `cancel` | yes, through the slot values a surface sets |
| `grade` | how serious, or how good | `info`, `success`, `warn`, `danger` | no |
| `emphasis` | how loudly it reads | `high`, `low`; unset is normal | yes, as `--wzl-emphasis-fg` |
| `tint` | an exact color | an index into the theme's tint list, or a `ColorSource` | no |

Color resolves as `hue = tint ?? grade ?? stance`, and emphasis sets how loudly
that hue shows. `danger` is the only red word: a delete button takes
`grade="danger"`, and there is no destructive stance (2026-10-23). A `danger`
dialog's Cancel button stays plain, because grade does not recolor the controls
inside a surface. A tint does, and so does a stance whose theme declares
`--wzl-stance-<stance>-accent`; a named tint wins over the stance (2026-12-04). A component may still read its parent's
`--wzl-grade` as a hint. Button's accent-filled button is `stance="confirm"`,
not a variant: `variant` (`solid`, `ghost`, `link`, and their kin on other
components) says only how a component is drawn.

The value lists, `GRADE_TOKENS`, `EMPHASIS_FG`, `EMPHASIS_SLOTS` and
`GRADE_SLOTS` live in `@weasel-js/theme`. `useAppearance()` (`@weasel-js/ui`)
writes `data-stance`, `data-grade`, `data-emphasis` and `data-tint` on a
component's root, with `--wzl-tint`, `--wzl-grade` and `--wzl-emphasis-fg`
inline. A tint resolves through `colorSourceCss` (`useColorCss` in a component),
as every other color a kit component takes. The hud `window` takes the same
props, drawn in WebGL from the resolved theme: `resolveStanceSlots` makes the
lookup the generated CSS makes, and the emphasis and grade overrides come from
the same slot tables. Anything else that takes several colors (chart series,
diagram categories) takes a `ColorList`, read with `colorAt` / `colorCssAt`.

The theme decides how a stance looks. A stance reads
`--wzl-stance-<stance>-<slot>` (the slots are `STANCE_SLOTS`) and falls back to
the surface's own look, so a theme declares only what a stance changes. A nested
panel reads `-nested-<slot>` first. The generated rules apply stance, then
emphasis, then grade, so grade wins the hue, and a named tint wins over both.
A stance with no `accent` leaves its controls the accent they inherit: the
accent tokens are registered as `<color>` (`@property` in each generated
region), so a declaration reading an unset stance accent inherits instead of
going empty.

To give another surface the props, add it to
`packages/ui/scripts/stanceSurfaces.ts` with its base look, put an empty
generated region in its stylesheet, run `npm run gen:stances`, paint its
properties from the `--_s-*` names, and spread `useAppearance()` on its root.

Tints mix `in oklab`. In `oklch` the mix takes its hue from weasel's slightly
blue grays, so a green tint comes out blue.

### Motifs

A **motif** is how a titled frame draws its title and its edge: a visual idiom
borrowed from something real. It's neither a stance (the angle a surface comes from) nor a
theme (token values). `<MotifFrame motif>`, `<PropertyPanel motif>`, `<PropertyGroup motif>` and
`<Subpanel motif>` take one from a factory: `sheet()` (a raised sheet titled along the top, a
panel's default), `rule()` (a title between two rules, a group's default), `divider()` (a small
title trailed by a rule, a subpanel's default), `stereo()` (a label bar along one edge, as on the
back of an A/V receiver), `notch()` (the title cut into the border), `tab()`, `plaque()` (the tint
fills the frame), `well()` (a sunken well, a settings form's groups) and `titlebar()` (a solid strip
across the top, as a desktop window is titled). The root barrel has them as `motifs.stereo()`;
`@weasel-js/ui/components/MotifFrame` exports the bare names. `<DefaultMotif panel group subpanel>`
changes the default for each kind of frame below it, and its `named` map gives motifs a schema
group can ask for by name; that is how an app pairs a theme with the motif it wants.

`titlebar` is the one motif a theme repaints: its strip, its title's color and
alignment, and the frame's border and inset are the `--wzl-titlebar-*` hooks,
and its edge takes `--wzl-bevel-raised`. A frame that names a tint paints the
tint over the theme's strip.

A motif renders the frame's root element itself, so it picks the element as well
as the layout: `notch` must be a `<fieldset>`, because a `<legend>` cuts the
border where a positioned title would only cover it. Geometry belongs to the
motif and color to the stance. A motif paints its own border widths, padding and
radii, and reads only colors and the title's type from the `--_s-*` slots,
because a theme's stance tokens are tuned for one look (`clarify` sets a border
width of 0) and would erase the edge another motif is made of. `rule` is the
exception: its look is the slots' defaults.

To write a motif, return `{ id, params, render(frame) }` from a factory, spread
`withMotifClass(frame.root, yourClass)` on the root, and place `frame.heading`'s
parts. `--_edge` is the tint, or the stance's border color without one, and
`--_edge-ink` is black or white, whichever reads on it. A motif that fills with
something else redefines `--_edge` on its root, and the ink follows. The ink
switches at oklch L 0.564: WCAG's 4.5:1 holds for white below a luminance of
0.183 and for black above 0.175, so the switch has to sit within a hundredth of
that lightness, or the losing side falls short there.
