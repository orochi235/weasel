---
packages: [routing, core, minimap, hud, guides, kernel3d]
---

# 5.13 Contributions

A **contribution** is a registry entry: what it contributes to a canvas, and when it is eligible. Every role is
optional and independent, so an entry that only routes input declares only `bindings` and `actions`. Tools and
keymaps are contributions with particular eligibility. A canvas's form is a **`SurfaceContribution`**, which adds
the roles only a mounted surface can install (views, markers, hit-tested layers, `attach`, frame hooks) and is the
unit a feature ships as: installing it installs every role it declares, and removing it removes them.

`@weasel-js/routing`'s root, which needs no React, carries the types (`Contribution`, `ContributionRouting`,
`ContributionChrome`, `ContributionDeps`, `Eligibility`, `EligibilityState`, `AssemblyInputs`, `OverlayPosition`,
`HotkeyTrigger`, `ToolPresentation`), the tiering functions (`liveScope`, `assembleEntries`, `scopeBindings`),
`mergeContributions`, the mode-shortcut builders, and the rule algebra (`Rule`, `evaluate`, and the rest). Its
`@weasel-js/routing/react` subpath carries `useContributions`, `useOffhandAction`, and `alwaysOn`; React is
routing's optional peer (`>=18`).

`@weasel-js/core` re-exports the types, `liveScope`, `assembleEntries`, `scopeBindings`, and the mode-shortcut
builders from its root, with `Contribution` and `ContributionChrome` bound to `RenderLayer<unknown>` overlays.
It adds `SurfaceContribution`, `ContributionDepReader`, `ContributionFrameCtx`, its own `mergeContributions`, the
version check (`KIT_VERSIONS`, `checkRequirements`, `satisfiesRange`, `VersionCheck`), the `<SceneCanvas ambient>`
prop, and `AmbientContributionsProvider`, `AmbientContributionsBoundary`, and `useProvidedAmbient`. It does not
re-export `useContributions` or `alwaysOn`. React is a required peer of core.

Bindings and their tiers are [§5.5](05-bindings.md); actions, [§5.3](03-actions.md); deps and dep sources,
[§5.4](04-deps-dependencies.md); the dispatcher that walks the tiers, [§5.6](06-the-dispatcher.md); input scopes,
[§5.10](10-input-scopes.md); keymaps, [§5.11](11-keymaps.md); tools, [§5.12](12-tools.md); presets and
`features`, [§5.14](14-presets.md); chrome visibility rules,
[§5.15](15-affordances-and-chrome.md); modes and capability tags,
[§5.19](19-modes-and-capabilities.md); render layers, [§4.5](../04-drawing/05-render-layers-and-slots.md);
views and view markers, [§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md); frame hooks in the paint
loop, [§4.4](../04-drawing/04-the-paint-loop.md#on-a-contribution); shipping a feature,
[§15.2](../15-extending/02-shipping-a-feature.md). The guide teaches contributions in
[Chapter 17](../../17-presets-and-contributions.md).

## `Contribution`

```ts
interface Contribution<TOverlay = KernelOverlay> extends ContributionRouting, ContributionChrome<TOverlay> {
  def?: unknown;
}
```

`ContributionRouting` is what routing reads; `ContributionChrome` is what an entry draws and how a palette shows
it, none of which reaches the dispatcher.

| Field | Shape | Default | Role |
|---|---|---|---|
| `id` | `string` | required | The entry's id: the `ownerId` of its bindings, and the name `claimed`, `focus`, and the hotkey stack use. |
| `eligibility` | `Eligibility` | required | When its bindings are live ("Eligibility", below). |
| `bindings` | `GestureBinding[]` | none | Gesture-to-action bindings, tiered by `eligibility` ([§5.5](05-bindings.md)). |
| `actions` | `Action[]` | none | Actions its bindings name, registered while the entry is installed. |
| `menus` | `MenuDef[]` | none | Menus it declares: always, for an ambient entry; while active, for a tool. |
| `deps` | `ContributionDeps` | none | Dep sources by dep name, installed for as long as the entry is registered, whatever its eligibility. A source may read the one it displaces. |
| `watch` | `(changed: () => void) => () => void` | none | Hears when a source in `deps` may answer differently and calls `changed`; returns the unsubscribe. Without it, chrome showing an action's `enabled` or `active` state keeps what it last read. |
| `overlay` | `TOverlay | TOverlay[]` | none | One layer, or several in the given order, painted only. Routing never reads a layer; it hands the live ones back in scope order. |
| `overlayPosition` | `OverlayPosition` | `'top'` | `'top'`, `'before-selection'`, or `'after-selection'`, for every layer in `overlay`. With no selection overlay in the stack, all three are `'top'`. |
| `presentation` | `ToolPresentation` | none | What a palette shows ([§5.12](12-tools.md)). |
| `def` | `unknown` | none | The authored form, for reflection. |

`ContributionDeps` is `{ [K in DepName]?: DepSource<K> }`. `KernelOverlay` is the overlay type merged into
routing's `OverlaySchema`, `unknown` when none is; core binds it to `RenderLayer<unknown>`.

## Eligibility

`Eligibility` is a set, not one value: the hand tool is both palette-selectable and held on space, and both hold
at once.

| Field | Shape | Live |
|---|---|---|
| `focus` | `boolean` | At `'active'` while this entry is the focused one. Exclusive: one focused entry at a time. |
| `offhand` | `HotkeyTrigger` | At `'hotkey'` while this key is held. |
| `always` | `boolean` | At `'ambient'` regardless of what is focused. |
| `claimed` | `true | readonly string[]` | At `'ambient'`, only for input that hit one of the entry's own affordances: one whose `owner` is the entry's id, or, given a list, one of those ids. Input that hit no affordance, a keystroke among it, never reaches it. |
| `capabilities` | `CapabilityTag[]` | A filter: wherever the entry would otherwise be live, it is live only while the active mode allows every tag. Registering an entry with a malformed tag, `*.create` among them, throws. |
| `keymap` | `true | { unbound?: KeymapUnbound }` | At `'hotkey'`, only while it is the innermost open keymap ([§5.11](11-keymaps.md)). |

`HotkeyTrigger` is `'space' | 'alt' | 'ctrl' | 'meta' | 'shift'` or any `KeyboardEvent.key`, matched
case-insensitively; the named keys map to their DOM names (`'space'` is `' '`, `'ctrl'` is `'Control'`).

### The tier

```ts
function liveScope(id: string, eligibility: Eligibility, state: EligibilityState): BindingScope | null
```

The scope tier is derived from whichever condition is live, never from where a consumer passed the entry. The
first test that settles wins:

| Order | Test | Tier |
|---|---|---|
| 1 | `capabilities` given, and `state.allows` refuses them | `null` |
| 2 | `keymap` set | `'hotkey'` if `state.openKeymap` is `id`, else `null` |
| 3 | `id` is in `state.engagedIds` | `'hotkey'` |
| 4 | `focus`, and `state.focusedId` is `id` | `'active'` |
| 5 | `always` | `'ambient'` |
| 6 | `claimed`, and `state.inputOwner` is absent or owned by the entry | `'ambient'` |
| | otherwise | `null` |

- **A held id reaches the hotkey tier whatever it declares.** `engagedIds` is the active-tool context's hotkey
  stack, which a palette pick and the `tool.offhand` action both push onto.
- **A keymap is live nowhere else.** An entry with `keymap` set skips every later test.
- **`always` outranks `claimed`.** An entry declaring both is live for all input.

| `EligibilityState` field | Meaning |
|---|---|
| `focusedId` | The focused entry's id, or `null`. |
| `engagedIds` | Ids held by a hotkey. |
| `allows` | Whether the active mode allows a tag list. Omitted: everything is allowed. |
| `openKeymap` | The innermost open keymap's id. |
| `inputOwner` | The `owner` of the affordance the routed input hit, `null` for none. Absent when no input is being routed (drawing overlays, asking whether any binding could match), where a `claimed` entry counts as live. |

### Assembling

```ts
function assembleEntries<T extends Contribution<unknown>>(entries: Iterable<T>, inputs: AssemblyInputs):
  { ordered: T[]; state: EligibilityState }
function scopeBindings(entries: Iterable<Contribution<unknown>>, state: EligibilityState,
  overrides?: ResolvedBindingOverrides): ScopedBinding[]
```

`assembleEntries` is the one walk both the dispatcher's bindings and a canvas's overlays come from, so a tool the
dispatcher would not route to is never drawn. Held entries lead, newest hold first, then the rest in the order
given. `AssemblyInputs` takes `focusedId`, `hotkeyStack` (oldest first), and optionally `allowedCapabilities`
(omitted: no mode system, everything allowed), `openKeymap`, and `inputOwner`, and turns them into the
`EligibilityState`.

`scopeBindings` tags every live entry's bindings with its tier and the entry's id as owner, with binding overrides
applied, in entry order; an entry with no live tier contributes nothing. Within one tier and one specificity,
entry order decides which of two bindings wins ([§5.5](05-bindings.md#where-bindings-come-from)). An entry live at
`'hotkey'` and held on a modifier key (by its `offhand` trigger, or by an override of its `tool.offhand.<id>`
binding) has each binding that does not mention that modifier read with it optional, since the key stays down
through every gesture the hold is for. A binding that names the modifier keeps what it says.

## `useContributions` { .react }

```ts
function useContributions<TOverlay = KernelOverlay>(opts: UseContributionsOptions<TOverlay>): ContributionsApi<TOverlay>
```

Assembles one registry: every entry's bindings and overlays, each tiered by its own eligibility. It needs an
active-tool node in scope (`<ActiveToolContextProvider>`, `<WeaselProvider>`, or any `<InputScope>`, which
`<SceneCanvas>` mounts) and throws without one. `useTools` is built on the same assembly
([§5.12](12-tools.md)).

| Option | Default | Meaning |
|---|---|---|
| `entries` | required | Every entry, in declaration order. Rebuilt every render is fine: identity follows content. |
| `focused` | required | The focused entry wanted, or `null`. First mount wins: it seeds the shared slot only when the slot is still empty. |
| `modes` | none | The `ReadonlyModeRegistry`. The active mode gates overlays as it gates bindings; the dev conflict check reads every mode. Without one nothing is barred and the check uses `DEFAULT_MODES`. |

| `ContributionsApi` member | Shape |
|---|---|
| `entries` | The entries, as passed. |
| `focused` | The focused id, or `null`. |
| `setFocused(id)` | Writes through to the shared active-tool context. |
| `routed` | The newest hold the mode allows, else the focused entry if the mode allows it, else `null`. |
| `routedNow()` | `routed` as it is at the call, before a move of the slot or the mode has rendered. |
| `overlays(position?)` | Every live entry's overlay layers at `position` (default `'top'`), ordered active, then hotkey, then ambient. An entry the mode bars draws nothing. |

- **It binds `tool.offhand`** for every entry declaring `offhand`, in the nearest actions registry, by
  `useOffhandAction(entries)`. A host that assembles above its own registry calls `useOffhandAction` itself, as
  `<SceneCanvas>` does; with no registry it registers nothing. Callers over one registry share one action holding
  the keys of all of them, and a key two of them bind goes to the newest.
- **In dev it runs the route-conflict check** over its entries, the registry's actions, overrides, and modes,
  again whenever the registry changes ([§5.5](05-bindings.md)).
- **The result is memoized**, so it is safe as an effect dependency.

`alwaysOn(entry)` returns `entry` with `always: true` added (and `offhand` from its `def.hotkey`, if any), or
`entry` itself when it already declares that. An entry declaring `claimed` gets no `always`: it stays live only
for input on its own affordances. It is what `useTools` does to each `ambient` entry, for a host
routing an always-on entry outside `useTools`.

## `SurfaceContribution`

```ts
interface SurfaceContribution extends Contribution {
  views?: readonly CanvasViewProps[];
  markers?: readonly ViewMarkerProps[];
  layers?: readonly RenderLayer<unknown>[];
  attach?: (api: CanvasExtensionApi, deps: ContributionDepReader) => () => void;
  beforePaint?: (ctx: ContributionFrameCtx) => void;
  afterPaint?: (ctx: ContributionFrameCtx) => void;
  requires?: KitRequirements;
}
```

| Role | Installs |
|---|---|
| `views` | Views on the surface, as `<SceneCanvas views>` takes ([§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md)). |
| `markers` | View markers, as `<ViewMarker>` elements would ([§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md#view-markers)). |
| `layers` | Layers registered on the mounted canvas, as `registerLayer` would: painted above every view and, where a layer has `hitTest`, hit-tested as an affordance its bindings can target. Unlike `overlay`, these take presses. |
| `attach` | Runs once the surface mounts and returns its teardown, for what the other roles cannot say: a subscription, a listener on the canvas element. |
| `beforePaint` | Runs on every frame the surface paints, before the paint. |
| `afterPaint` | Runs after a frame's pixels land. A frame that painted nothing runs none. |
| `requires` | Semver ranges for the kit versions the entry was written against: `{ core: '^1.7' }`. |

**How a canvas installs the roles** (`<SceneCanvas>`, for every entry in its tools registry and its ambient list):

- **Actions** register into the canvas's actions registry, ambient entries' as well as tools'.
- **Deps, `watch`, and `attach`** are keyed by the role object, not the entry, so an entry rebuilt every render
  still installs once. `attach` reinstalls when the surface's API or dep registry is replaced: torn down on the
  old one, attached to the new. Build the entry once, in a `useMemo` or at module scope.
- **Layers** register in entry order (registered tools, then `ambient` in array order), and an entry's own in
  array order; the last registered is hit first. When any entry's list changes, every entry's layers register
  again, so the order holds.
- **Views and markers** render in this order: the `views` prop, contributions' views, views added through the
  handle, then contributions' markers.
- **Frame hooks** run in entry order, one subscription per phase, and only while some entry declares that phase;
  one that throws is logged once per entry and phase and skipped ([§4.4](../04-drawing/04-the-paint-loop.md#on-a-contribution)).
- **Menus** of ambient entries are defined with no owning tool.

| `ContributionDepReader` member | Shape |
|---|---|
| `get(name)` | `<K extends DepName>(name: K) => DepSchema[K] | undefined` |
| `subscribe?(listener)` | Hears that what `get` answers may have changed: a dep sourced, replaced, or removed, or a source's value changed. Returns the unsubscribe. Absent where the surface has no dep registry. |

`ContributionFrameCtx` carries `time`, `view`, `requestFrame()`, and `deps`; its table is in
[§4.4](../04-drawing/04-the-paint-loop.md#on-a-contribution).

### Version requirements

`<SceneCanvas versionCheck>` (`VersionCheck`) says what an unmet `requires` does: `'warn'` (default) logs once in
development, `'strict'` throws in every build, `'off'` skips the check.

| Name | Shape | Does |
|---|---|---|
| `KitVersions` | `{ core: string }` | The packages a contribution can require, by name without the scope. Only core reports a version. |
| `KitRequirements` | `{ readonly [K in keyof KitVersions]?: string }` | A `requires` map. |
| `KIT_VERSIONS` | `Readonly<KitVersions>` | The running versions. |
| `checkRequirements(requires, running?)` | `=> RequirementMismatch[]` | Every requirement not met, against `running` (default `KIT_VERSIONS`). A package whose version reads `0.0.0-unknown` is skipped. |
| `satisfiesRange(version, range)` | `=> boolean | null` | Whether `version` is in `range`; `null` when either cannot be read. |
| `RequirementMismatch` | `{ package, range, running, reason }` | `reason` is `'unsatisfied'`, `'invalid-range'`, or `'unknown-package'`. |

The range grammar is npm's everyday subset: `^`, `~`, `>=`, `>`, `<=`, `<`, `=`, bare and partial versions (`1.7`,
`1.x`, `*`), a space for AND, and `||` for OR. Hyphen ranges are not read. A prerelease orders below its release,
with no opt-in needed, except at an exclusive upper bound: `^1.4` does not admit `2.0.0-rc.1`.

## Installing { .react }

### `<SceneCanvas ambient>`

`ambient?: readonly SurfaceContribution[]` holds always-on entries registered beside the canvas's tools. Every
role of each installs from this one list and uninstalls when the entry leaves it. A tool is a contribution, so one
can go here; `useTools` declares each `always` (`alwaysOn`), except one declaring `claimed`.

A canvas's always-on list is assembled in this order:

| Order | Source |
|---|---|
| 1 | The enabled presets' `contributions` ([§5.14](14-presets.md)) |
| 2 | What the presets' `build` made on this canvas |
| 3 | Entries from enclosing `AmbientContributionsProvider`s that `ambient` has no entry of the same id for |
| 4 | `ambient` |
| 5 | The kit's long-press feedback: none when `longPress.feedback` is `false`, and the entry given when it is a `SurfaceContribution` |
| 6 | The kit's view-marker drag, unless `actions` is `null` |

**Under a `tools` takeover** (a `ToolsApi` passed as `tools`, [§5.12](12-tools.md#mounting-tools)), these entries
still apply, except one whose id the takeover holds, which the takeover's entry replaces. Their overlays draw
after the takeover's, gated on the active mode.

### Provided from above

| Name | Does |
|---|---|
| `AmbientContributionsProvider` | Props `contributions` (pass a stable array: a new one reinstalls them) and `children`. Installs them on every `<SceneCanvas>` below, ahead of its own `ambient`, so a menu both define lists the provided sections first. An `ambient` entry with the same id replaces a provided one. Nested providers accumulate; an inner entry replaces an outer one of the same id. |
| `AmbientContributionsBoundary` | Below it, no enclosing provider's entries reach a canvas. |
| `useProvidedAmbient()` | The entries the enclosing providers supply, inner replacing outer by id. For a host deciding whether to defer to an entry the app already provided. |

### `mergeContributions`

```ts
function mergeContributions<T extends Contribution<unknown>>(...bundles: readonly (readonly T[])[]): T[]
```

Concatenates bundles into one list, in order: entry order decides which of two same-specificity bindings in one
tier wins. Routing's throws on a duplicate entry id, and on one dep name provided by two entries. Core's, which
is the one `@weasel-js/core` exports and takes `SurfaceContribution`s, also throws on a view id or marker id added
by two entries.

## Rules: an action's `eligible`

An entry's `eligibility` decides when its bindings are live. An action's `eligible` field is a different thing: a
`Rule` the dispatcher evaluates against the `RuleCtx` to decide whether the action may run at all
([§5.3](03-actions.md)), and that chrome visibility reads too ([§5.15](15-affordances-and-chrome.md)).
The tree type and its evaluation are routing's; the fluent builders (`cond`, `when`, `and`, `or`, and the rest)
are core's.

```ts
type Rule = Selector | { all: readonly Rule[] } | { any: readonly Rule[] } | { not: Rule }
  | { when: (ctx: RuleCtx) => boolean }
```

A node is one form: a selector key beside an operator, or two operators, does not type-check. Require both with
`{ all: [{ mode: 'normal' }, { any: [...] }] }`.

Empty `all` is true (`ALWAYS`); empty `any` is false (`NEVER`). The keys of one `Selector` AND together:

| `Selector` key | Passes when |
|---|---|
| `selection` | `{ is?, atLeast?, empty? }` matches the selection's length. |
| `mode` | The mode id is the string, or `{ not }`, or `{ in }`. |
| `capability` | A tag, every tag of an array, `{ in }` any one, or `{ not }` absent, among `allowedCapabilities`. |
| `gesturing`, `actionIs` | An action is in flight; it has this kind. |
| `modifierHeld` | That `ModifierState` key is down. |
| `focused`, `hovering`, `hoveringSelected` | As named. |
| `zoomAtLeast` | `ctx.zoom` is at least this; a context with no zoom fails. |
| `editingAnchors` | Matches `ctx.editingAnchors`; absent is `false`. |
| `resizable` | Matches `ctx.selectionResizable`; absent is `true`. |
| `coarsePointer`, `canHover` | Match `ctx.device`; absent is `DEFAULT_DEVICE_PROFILE` ([§4.11](../04-drawing/11-devices.md)). |

| Function | Does |
|---|---|
| `evaluate(rule, ctx)` | Pure; cheap enough to run per frame for every piece of chrome. |
| `describeRule(rule)` | A short string (`all(mode:normal, focused:true)`), for inspectors. Never throws. |
| `rulesExclusive(a, b)` | `true` is a proof that no context passes both; `false` means they may overlap. A `when` overlaps everything. |
| `ruleCanHoldIn(rule, mode)` | `false` is a proof the rule cannot hold in that `ActiveMode`; `true` means it may. |
| `buildRuleCtx(args)` | Assembles a `RuleCtx` from `BuildRuleCtxArgs`. |
| `DEFAULT_ALLOWED_CAPABILITIES` | What a canvas with no mode registry allows: the normal mode's tags, so `capability:` rules still pass. |

## Contributions routing builds

| Builder | Returns |
|---|---|
| `createModeShortcutsContribution(registry, handlers)` | `'modes.shortcuts'`, `always`, with one action per mode shortcut this platform has a chord for, gated on the mode it acts on. Pass it to `ambient` and the same registry to `modes` ([§5.19](19-modes-and-capabilities.md)). |
| `createModeMachineShortcuts(machine, opts?)` | The same for a `ModeMachine`; entry keys only with `opts.target`. |
| `createKeymapContribution(def)` | A keymap and its leader entry ([§5.11](11-keymaps.md)). |
| `defineTool(def)` | A tool: `focus`, plus `offhand` and `capabilities` from its def ([§5.12](12-tools.md)). |

## Worked examples

Each is a function returning a `SurfaceContribution`, installed with `<SceneCanvas ambient={[…]}>`.

| Builder | Package | Eligibility | Roles |
|---|---|---|---|
| `createMinimapContribution(opts)` | `@weasel-js/minimap` | `always` | `views`, `actions`, `bindings`, `overlay`, `attach` |
| `createLinkedCursorContribution(opts?)` | `@weasel-js/minimap` | `always` | `overlay`, `attach` |
| `createHudContribution(hud?, options?)` | `@weasel-js/hud` | `claimed: true` | `actions`, `bindings`, `attach` |
| `createRulers(opts).contribution` | `@weasel-js/guides` | `always` | `actions`, `bindings`, `layers`, `attach`, `beforePaint` |
| `createCameraRigContribution(camera3d, opts?)` | `@weasel-js/kernel3d` | `always` | `actions`, `deps` |

## Read from

`packages/routing/src/contributions/`: `types.ts`, `eligibility.ts`, `assemble.ts`, `merge.ts`,
`useContributions.ts`, `conflictSig.ts`, `heldModifier.ts`, `modeShortcuts.ts`, and `index.ts`;
`packages/routing/src/eligibility/`: `rule.ts`, `ruleCtx.ts`, `exclusive.ts`, `deviceProfile.ts`, and `index.ts`;
`packages/routing/src/tools/useTools.ts` (`alwaysOn`); `packages/routing/src/index.ts`, `src/react.ts`, and
`package.json`; `packages/core/src/canvas/extension/surfaceContribution.ts`, `ambientContributions.tsx`, and
`kitRequirements.ts`; `packages/core/src/canvas/SceneCanvas/SceneCanvas/`: `SurfaceDeclarations.tsx`, `useCanvasTools.ts`,
`useContributionRoles.ts`, `contributionFrameHooks.ts`, `useSceneGestureDispatcher.ts` (`entriesById`), `props.ts`
(`ambient`, `versionCheck`), and `features.ts` (`contributions`); `packages/core/src/tools/overlayBinding.ts`;
`packages/core/src/barrel/renderer.ts`, `canvas.ts`, and `chrome.ts`; `packages/minimap/src/createMinimapContribution.ts`;
`packages/hud/src/tool.ts`; `packages/guides/src/rulers/createRulers.ts`; `packages/kernel3d/src/orbit/cameraRig.ts`
(2026-12-12).

Not yet covered here, and still to be read from the source: `useFeatureBindings`, which registers the standard
actions a canvas's tools and contributions bind, and `useMarkerGate`, which gates the view-marker drag on the
canvas's entries.
