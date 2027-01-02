---
packages: [core]
---

# 15.2 Shipping a feature

A **feature** is what a package hands a canvas so that one behavior works: its actions, bindings, layers, painters,
settings, and whatever else that behavior needs, delivered as one value the app passes in. The kit has two such
carriers. A **preset** (`FeaturePreset`) is a behavior a canvas turns on through `<SceneCanvas features>`. A
**contribution** (`SurfaceContribution`) is what attaches to a mounted surface through `<SceneCanvas ambient>`,
an `AmbientContributionsProvider`, or a preset's own `contributions`. This page is what a package author decides
when shipping one: which carrier, what runs each frame, which kit versions it was written against, where its
runtime and authoring halves divide, how its tunables are declared, and what it may export.

Everything named here comes from `@weasel-js/core`'s root: `FeaturePreset`, `SurfaceContribution`,
`ContributionFrameCtx`, `ContributionDepReader`, `mergeContributions`, the version check (`KIT_VERSIONS`,
`KitVersions`, `KitRequirements`, `RequirementMismatch`, `checkRequirements`, `satisfiesRange`, `VersionCheck`),
`VERSION`, `AmbientContributionsProvider`, and `coreKitSettingsSchema`. `@weasel-js/core/presets` carries core's
two presets, `view` and `viewTools`. React is a required peer of core (`>=18`), so all of them need it through the
package, although `surfaceContribution.ts`, `kitRequirements.ts`, and `version.ts` use no React themselves. A
settings schema is written with `@weasel-js/prefs-schema` (`pref`, `PrefValuesOf`, `PX_UNIT`), which needs no
React; the settings type it extends, `KitSettings`, is declared in `@weasel-js/react`.

Neighbors: every unit a feature is made of is indexed in [§15.1](01-extension-units.md); the
registries they land in, in [§15.3](03-the-registry-catalog.md). A contribution's fields,
eligibility, and installation order are [§5.13](../05-input/13-contributions.md); a preset's roles and how they
combine, [§5.14](../05-input/14-presets.md). Frame hooks in the paint loop are
[§4.4](../04-drawing/04-the-paint-loop.md#on-a-contribution). Tiers, entry points, and the composer and player
rule are [§1.2](../01-orientation/02-packages.md); version numbers and releases, [§1.5](../01-orientation/05-versions-and-releases.md);
kit settings, [§12.3](../12-settings/03-kit-settings.md); schemas, [§12.1](../12-settings/01-schemas.md).

## Preset or contribution

The rule: **a preset for behavior a canvas turns on, a contribution for what must attach to a surface.** The two
are not alternatives at the same level. A preset carries contributions (its `contributions` role, and the
`contributions` its `build` returns), so a feature that needs both ships a preset holding its entry.

Some roles only one carrier has. A feature needing any role in the first table is a preset; one needing any role in
the second is a contribution, or a preset carrying one.

| Only a preset says | Role |
|---|---|
| How a node kind paints, in the scene's own registry | `shapes` |
| A layer by slot (the grid slot, or a named layer) | `layers` |
| Where gestures snap | `snapSources` |
| What every move or resize also does | `moveBehaviors`, `resizeBehaviors` |
| Which selection chrome is drawn, and its visibility rules | `chrome`, `chromeRules` |
| The canvas's selection and the chrome that draws it | `selection`, `selectionChrome` |
| What path editing adds | `pathEdit` |
| How a node kind is classed, inserted, and edited | `routing`, `insertNodeFactories`, `insertKinds`, `properties` |
| Tools it mounts, and actions registered only when a tool binds them | `tools`, `toolActions` |
| What pasting or dropping content makes | `contentHandlers` |
| React components rendered in the canvas | `components` |
| Its place among other presets | `refines`, `includes` |

| Only a contribution says | Role |
|---|---|
| Views on the surface, and view markers | `views`, `markers` |
| Layers that take presses | `layers` (a `SurfaceContribution`'s, hit-tested where a layer has `hitTest`) |
| When its bindings are live | `eligibility` (`focus`, `offhand`, `always`, `claimed`, `capabilities`, `keymap`) |
| Dep sources, and a way to say they changed | `deps`, `watch` |
| Menus | `menus` |
| Work against the mounted canvas, with a teardown | `attach` |
| Work on every frame | `beforePaint`, `afterPaint` |
| The kit versions it was written against | `requires` |

Both carry `actions`. A preset's bindings come from its `ambient` function or its contributions.

| Carrier | Installed through | Reaches |
|---|---|---|
| `FeaturePreset` | `<SceneCanvas features>` | That canvas. |
| `SurfaceContribution` | `<SceneCanvas ambient>` | That canvas. |
| `SurfaceContribution` | `AmbientContributionsProvider` | Every `<SceneCanvas>` below it, ahead of each one's `ambient`. |
| `SurfaceContribution` | A preset's `contributions`, or its `build` | Every canvas the preset is on. |
| `Contribution` (routing's, with no surface roles) | `useContributions` | Any host that mounts a dispatcher ([§5.13](../05-input/13-contributions.md#usecontributions)). |

- **A contribution that paints a node kind registers the painter itself.** Only a preset has `shapes`. measure's
  entry registers its painter in `nodeShapesOf(scene)` from `attach` and returns the disposer with its layer's.
- **Ids answer for the whole surface.** Core's `mergeContributions` throws on an entry id, a dep name, a view id, or
  a marker id that two entries both add.
- **A preset declares no `requires`.** The version check reads only the entries a surface installs, so a preset
  states its requirement on a contribution it carries.

### How the kit's packages ship one

| Shape | Returns | Example |
|---|---|---|
| `create…Preset(options)` | `FeaturePreset` | guides' `createGridPreset`: the grid in the `grid` layer slot and a snap source on the same origin. |
| `create…Contribution(…)` | `SurfaceContribution` | measure's `createMeasurementsContribution(scene, ms)`, `claimed: true`, with actions, bindings, and an `attach` that registers its painter and layer; replay's `createRecordingContribution`. |
| A `/presets` subpath | Presets under short names, for a namespace import | `core/presets`, `editing/presets`, `path-tools/presets`, `text-tools/presets`. Importing the entry loads every preset's actions. |

A builder is a function because the entry closes over what it was built for (a scene, a recording session, a grid's
options). Build it once per canvas, in a `useMemo` or at module scope: see "Keyed by the role object", below.

## Frame hooks and `attach`

A contribution's `beforePaint` runs on every frame the surface paints, before the paint; `afterPaint` runs after a
frame's pixels land. Both take a `ContributionFrameCtx` (`time`, `view`, `requestFrame()`, `deps`; table in
[§4.4](../04-drawing/04-the-paint-loop.md#on-a-contribution)). `attach(api, deps)` runs once the surface mounts and
returns its teardown.

| Role | Use it for | Rule that bites |
|---|---|---|
| `beforePaint` | State the entry's layers read, advanced once per frame. | Runs only on frames something else asked for. A hook that animates calls `ctx.requestFrame()` every frame it still has work, and stops calling it to let the loop go idle. |
| `afterPaint` | Reading what the frame drew. | A frame that painted nothing runs none. |
| `attach` | A subscription, a listener on the canvas element, a painter or layer registered by hand. | Reinstalls when the surface's `CanvasExtensionApi` or dep registry is replaced: torn down on the old one, attached to the new. |

- **Keyed by the role object.** `deps`, `watch`, and `attach` install once per object, not per entry. An entry
  whose roles are new objects every render tears them down and installs them again every render, and each new
  `beforePaint` or `afterPaint` function asks for a redraw. Build the entry, or at least its roles, once.
- **A new hook gets a frame.** When an entry's `beforePaint` or `afterPaint` arrives, or the surface's API is
  replaced, the surface requests a redraw so the hook runs without waiting for an unrelated paint.
- **A throwing hook is skipped, not fatal.** It is reported through `console.error` the first time it throws for
  that entry id and phase, then skipped silently; the frame goes on. The report is keyed by the entry's `id`, so a
  hook rebuilt every render is still reported once.
- **Order.** Hooks run in the surface's entry order: registered tools, then the ambient list in array order. One
  subscription per phase serves every entry, and only while some entry declares that phase.
- **`ctx.deps` is the reader `attach` gets.** `get(name)` answers `undefined` where the surface has no dep
  registry, and `subscribe` is absent there.

## Version requirements

```ts
requires?: KitRequirements   // on SurfaceContribution, e.g. { core: '^1.7' }
```

`KitRequirements` is `{ readonly [K in keyof KitVersions]?: string }`, and `KitVersions` has one key, `core`: only
core reports its version. Every `@weasel-js` package is released at one version
([§1.5](../01-orientation/05-versions-and-releases.md)), so a range on core is a range on the kit. The range grammar
and `checkRequirements`, `satisfiesRange`, and `RequirementMismatch` are tabled in
[§5.13](../05-input/13-contributions.md#version-requirements).

| `<SceneCanvas versionCheck>` | An unmet `requires` |
|---|---|
| `'warn'` (default) | Logs with `console.warn`, in development builds only. |
| `'strict'` | Throws an `Error`, in every build. |
| `'off'` | Is not checked. |

- **The check runs while the canvas renders**, over every entry it installs (its tools, its ambient list, and the
  entries kept beside a `tools` takeover). Under `'strict'` the throw comes out of `<SceneCanvas>`'s render, to the
  nearest error boundary.
- **One warning per requirement.** `'warn'` remembers each `requires` object it warned about, and each message, so
  a `requires` written inline (a new object every render) still warns once.
- **The message names the entry and every mismatch**: `[weasel] contribution "<id>" requires core ^1.7 (running
  1.6.0).` An unreadable range reads `which is not a range this check reads`; a package with no version reads
  `reports no version`. A key other than `core` is reported as an unknown package.
- **Where core does not know its version, nothing is checked.** `VERSION` is substituted at build time
  (`__WEASEL_CORE_VERSION__`, set by core's `vite.config.ts` for the published package and by
  `scripts/vite-build-info.ts` for a bundle of core's source in this repo). Without the define it reads
  `'0.0.0-unknown'`, and `checkRequirements` skips any package whose version ends in `-unknown`.
- **Not the action's `requires`.** An `Action`'s `requires` (`readonly DepName[]`) lists the deps its invoker reads
  ([§5.4](../05-input/04-deps-dependencies.md)). The two share a name and nothing else.

## Runtime and authoring halves

A feature that both plays and edits a document is split so that a *player*, a distributable that only plays,
renders, or loads what a *composer* app makes, installs none of the authoring half. The two halves go in separate
packages or separate subpaths, never one barrel; the rule and the entry kinds are in
[§1.2](../01-orientation/02-packages.md#composer-and-player).

| Package | Runtime half | Authoring half |
|---|---|---|
| prefs | Root: the schema and the store, no React. `/react`: the hooks. | `/edit`: the model behind a schema editor (tree edits, printing and diffing a schema, drafts), no React and no DOM. `@weasel-js/prefs-editor`, a package of its own, draws the editor over it. |
| prefs-schema | Root: the schema declarations. A package that only declares settings depends on this and never pulls in the store. | (none) |
| replay | Root: the recorder, `replayRecording`, recording files, and the session, with no core and no React. | `/canvas`: `createRecordingContribution`, the entry that binds a session to a mounted canvas. core is an optional peer, needed only here. |
| editing | `/engine`: what a host of any dimension binds (move, insert, area select, a picker select tool), loading none of the 2D presets or tools. | The root, editing for a 2D canvas as presets an app opts into, which `/presets` carries under short names. |

Each manifest declares a tier as `weasel.tier`, and `npm run check:tiers` (`scripts/check-package-tiers.mjs`,
rules in `scripts/lib/package-tiers.mjs`) fails where the tier disagrees with the dependency graph:

| Tier | A new feature package is this when | The check fails when |
|---|---|---|
| `plugin` | It is high-level functionality a canvas takes in through core's or the renderer's extension points. | It reaches neither `core` nor `renderer`, directly or not. |
| `other` | It is a host, an app frame, a file format, tooling, or a library beside the engine. | Never, beyond the tier being missing. |
| `base` | Core depends on it, directly or not. The graph decides it. | It says `base` and core no longer depends on it, or core depends on it and it says anything else. |
| `core` | Never: only `@weasel-js/core` is. | Any other package says it. |

Reaching core or the renderer does not make a package a plugin; it only makes `plugin` a tier it may declare.
`npm run graph:packages` draws the result.

## Kit settings and a prefs schema for its tunables

A tunable value goes in one of three places, by who sets it and how long it holds:

| The value | Declared as | Read by | Page |
|---|---|---|---|
| A user's preference for every component, set once (a hit radius, a timing) | A leaf in the package's kit-settings schema | `kitSettings.get(path) ?? CONSTANT` | [§12.3](../12-settings/03-kit-settings.md) |
| One run's setting, changeable after the fact | An `Action`'s `params`, a `PrefGroup` with one leaf per param | The invoker, from its params; a last-operation panel draws the form | [§6.16](../06-editing/16-the-last-operation.md) |
| One instance's configuration | An option of the builder (`create…Preset(options)`), or a prop | The feature, when built | (this page) |

A package ships its kit settings in one module, as core's `kitSettingsSchema.ts` and `kitSettings.ts` and
path-tools' `kitSettings.ts` do:

```ts
import type {} from '@weasel-js/react';
import { pref, PX_UNIT, type PrefValuesOf } from '@weasel-js/prefs-schema';
import { PEN_CLOSE_HIT_PX } from './pen/penPreviewLayer';

export const pathToolsKitSettingsSchema = pref.group('Path tools', {
  targets: pref.group('Targets', {
    penCloseHitPx: pref.number('Pen close reach', PEN_CLOSE_HIT_PX,
      { unit: PX_UNIT, min: 1, max: 48, step: 0.5 }),
  }),
});
export type PathToolsKitTargetSettings = PrefValuesOf<typeof pathToolsKitSettingsSchema>['targets'];

declare module '@weasel-js/react' {
  interface KitTargetSettings extends PathToolsKitTargetSettings {}
}
```

- **The schema's paths are the `KitSettings` paths.** A store built from it is what a provider hands down, and a
  component finds a leaf only at the path its area declares.
- **The type is the schema's values**, `PrefValuesOf<typeof schema>`, so one definition gives both the paths and
  the leaf types.
- **Each leaf's default is the reader's own constant**, imported from the module that reads it, and the reader
  falls back to that constant: `kitSettings.get('targets.penCloseHitPx') ?? PEN_CLOSE_HIT_PX`. The settings tree
  holds no default of its own.
- **Hit radii and dot sizes go under `targets`.** Augment `KitTargetSettings`, as path-tools does, rather than
  declaring a `targets` area of a different type. Any other area is a new key on `KitSettings`, as core's `view`.
- **The augmentation sits in the module that exports the schema**, and the package's root re-exports that module,
  so importing the package brings its area into `KitSettings`.
- **An action reads a setting through the `kitSettings` dep**, which core adds to routing's `DepSchema` as
  `kitSettings?: KitSettingsStore` and fills with the nearest provider's store at each invocation. The action lists
  `'kitSettings'` in its `requires`, as editing's `move`, `rotate`, and `insert` do; a tool hook reads
  `useKitSettings()`.
- **Depend on `@weasel-js/prefs-schema`, not `@weasel-js/prefs`.** prefs re-exports prefs-schema's declarations;
  `npm run check:reexported-deps` fails on a package that depends on prefs only for those names, since that pulls in
  the store, its storage, and React.

An app composes the packages' schemas with `mergePrefGroups` and mounts the result; the table of every package's
area is in [§12.3](../12-settings/03-kit-settings.md#each-package-adds-its-own-area).

## Public surface only

What a consumer imports is a package's public entries: its `exports` map, less the entries that are not public.
**Nothing marked `@internal` reaches consumer code.** A symbol whose own doc comment says `@internal` may be used
across the kit's own modules, and may never be exported from a public entry.

| Entry | Public | Holds |
|---|---|---|
| The root and named subpaths (`/react`, `/presets`, `/edit`, …) | Yes | The package's API. |
| `/internal` | No | Types or helpers a sibling package fills across the boundary: `routing/internal` (seams core fills), `prefs-schema/internal` (what prefs builds its store on), `svg/internal` (what lottie writes clips with), `renderer/internal` (image cache reads core makes). Each says "Not public API: it changes without notice." |
| `/test-seams` | No | Test-only reset hooks: `core/test-seams`, `editing/test-seams`. |

The checks that hold the line. All but `check:unnameable` run in `prepublishOnly` before a publish; `check:unnameable` runs in CI, after a build.

| Command | Fails when |
|---|---|
| `npm run audit:jsdoc -- --check` | A public export has no JSDoc block at its definition, or one marked `@internal` is reachable through a consumer entry. Reaching it only through a `test-seams` or `internal` entry counts as placed, not leaked. |
| `npm run check:unnameable` | A public declaration in a package's built `.d.ts` names a type no public entry exports, so a consumer could pass a value of it but not write its name. Names already unnameable are listed in `scripts/check-unnameable-types.allow.json`, and that list only shrinks. `test-seams`, `internal`, and `testing/` entries do not count as exporting. |
| `npm run check:react-free` | A subpath listed in `scripts/react-free-entries.mjs` as promising no React reaches React anywhere in its built module closure. |
| `npm run check:treeshake` | Importing one small symbol from built core ships more than a small budget, or a canvas handed one preset carries another preset's actions. |

- **Export every type a public declaration names**, so `check:unnameable` passes without growing its list.
- **A canvas carries only the presets it is handed.** `check:treeshake` builds a `<SceneCanvas>` given only
  editing's `select` preset and fails if the bundle holds any other preset's actions, so an app that does not
  import a feature does not ship it.

## Read from

`packages/core/src/canvas/extension/surfaceContribution.ts`, `ambientContributions.tsx`, and `kitRequirements.ts`;
`packages/core/src/canvas/SceneCanvas/`: `contributionFrameHooks.ts`, `useContributionRoles.ts`, and `props.ts`
(`versionCheck`); `packages/core/src/version.ts`, `kitSettings.ts`, `kitSettingsSchema.ts`, `entries.ts`,
`barrel/renderer.ts`, and `index.ts`; `packages/core/package.json`; `packages/routing/src/interactions/actions/action.ts`
(`requires`, `params`) and `src/internal.ts`; `packages/path-tools/src/kitSettings.ts`, `presets.ts`, and its
slice and pen readers; `packages/editing/src/engine.ts`, `presets.ts`, and its actions' `requires`;
`packages/guides/src/grid/preset.ts`; `packages/measure/src/measureContribution.ts`; `packages/replay/src/index.ts`,
`canvas.ts`, and `package.json`; `packages/prefs/prefs/src/index.ts`, `edit.entry.ts`, and `package.json`;
`packages/prefs/prefs-editor/src/index.ts`; `packages/prefs/prefs-schema/src/internal.ts`; `packages/svg/src/internal.ts`;
`packages/text-tools/src/presets.ts`; the root `CLAUDE.md` ("What gets its own package"); `scripts/check-package-tiers.mjs`,
`scripts/lib/package-tiers.mjs`, `scripts/check-unnameable-types.mjs` and its allow list, `scripts/audit-jsdoc.mjs`,
`scripts/check-reexported-deps.mjs`, `scripts/check-react-free.mjs`, `scripts/react-free-entries.mjs`,
`scripts/check-treeshake.mjs`, the root `package.json` (`prepublishOnly`), and `.github/workflows/ci.yml` (2026-12-13).

Not yet covered here, and still to be read from the source: how a package that ships tools also ships its
`ToolSet`s and a hook that builds them (path-tools' `usePathToolsTools`), and writing a changeset for a new feature
(`docs/releasing.md`).
