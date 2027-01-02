---
packages: [react]
---

# 12.3 Kit settings

A **kit setting** is behavior a user sets once for every component: a double-click interval, a drag threshold, a
hit radius, how long a tree waits between typeahead keys. `KitSettings` is one interface, keyed by area, that each
package augments with its own area. A provider sets values for everything inside it, and a component reads one leaf
by dotted path, falling back to its own constant where no provider sets it. Nothing in the settings tree holds a
default.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/react` | `KitSettings`, `KitTargetSettings`, the store (`createKitSettingsStore`, `NO_KIT_SETTINGS`), the path types, `KitSettingsProvider`, `useKitSettings`, and `useKitSetting`. | `react` (an optional peer, `>=18`) for the provider and the hooks. |
| `@weasel-js/routing` | `gestureKitSettingsSchema`, `GestureKitSettings`, `DEFAULT_KEYMAP_UNBOUND`, and the `gestures` area. | React, through the package. |
| `@weasel-js/core` | `coreKitSettingsSchema`, `CoreKitTargetSettings`, `ViewKitSettings`, `GestureKitSettings`; the `targets` and `view` areas; the `kitSettings` dep. | React, a browser, and WebGL2, through the package. |
| `@weasel-js/ui`, `@weasel-js/ui/kit-settings` | `uiKitSettingsSchema` and `HISTORY_COALESCE_MS` from the root; the subpath carries the schema module alone. | React, through the package. |
| `@weasel-js/path-tools`, `rig`, `kernel3d`, `labkit` | Each package's schema and the type of its area ([below](#each-package-adds-its-own-area)). | React, through each package. |
| `@weasel-js/prefs` | `kitSettingsCssOptions`, the CSS naming for kit settings. | No React. |
| `@weasel-js/prefs/react` | `KitSettingsFromPrefs`. | `react`. |

`@weasel-js/react` has one entry point. `kitSettings.ts`, which holds the store and the path types, uses no React;
`useKitSetting.ts`, which holds the provider and the hooks, imports it, and the root entry carries both, so
[§1.2](../01-orientation/02-packages.md)'s map lists the package as needing React and a browser.

Neighbors: the package's other shared React pieces are [§2.7](../02-foundations/07-shared-react-pieces.md); schemas
and `PrefValuesOf` are [§12.1](01-schemas.md); stores, `mergePrefGroups`, `usePrefsStore`, and `prefsCss` are
[§12.2](02-stores.md); every surface one schema draws on is
[§12.4](04-one-schema-every-surface.md). How a kit setting path is named, and the rule that a
component reads `useKitSetting(path) ?? CONSTANT`, are in [§1.4](../01-orientation/04-conventions.md). The rig's and
the path tools' own leaves are read where those tools are written up, in
[§6.14](../06-editing/14-rigging.md) and [§6.8](../06-editing/08-paths.md); 3D's orbit rates are
[§10.1](../10-other-spaces/01-3d.md). The guide teaches kit settings in
[Chapter 21](../../21-one-schema-every-surface.md).

```tsx
import { coreKitSettingsSchema } from '@weasel-js/core';
import { mergePrefGroups } from '@weasel-js/prefs';
import { KitSettingsFromPrefs, usePrefsStore } from '@weasel-js/prefs/react';
import { localStorageAdapter } from '@weasel-js/storage';
import { uiKitSettingsSchema } from '@weasel-js/ui/kit-settings';

const SCHEMA = mergePrefGroups('Kit settings', uiKitSettingsSchema, coreKitSettingsSchema);

function App() {
  const store = usePrefsStore(SCHEMA, { storage: localStorageAdapter, prefix: 'app.kit.' });
  return <KitSettingsFromPrefs store={store} css><Editor /></KitSettingsFromPrefs>;
}
```

## The settings type

`KitSettings` is an empty interface in `@weasel-js/react`'s barrel, one key per area. A package adds its area by
augmenting it from its own source:

```ts
import type {} from '@weasel-js/react';

declare module '@weasel-js/react' {
  interface KitSettings { tree: { typeaheadMs: number } }
}
```

- **Every leaf is a number, string, or boolean** (`KitSettingLeaf`). An area is a nested object of leaves.
- **The interface is declared in the barrel, not in `kitSettings.ts`.** An augmentation merges through one re-export
  hop, and a package re-exporting `@weasel-js/react` adds a second.
- **Every package's area type is its schema's values**, `PrefValuesOf<typeof schema>`, so the schema is the one
  definition of both the paths and the leaf types. Each schema's paths are the `KitSettings` paths, and each leaf's
  default in the schema is the reader's own module constant, imported from the module that reads it.
- **`targets` is shared.** Hit radii and dot sizes from several packages all live under `targets`, typed
  `KitTargetSettings`. A package adds its keys by augmenting `KitTargetSettings` and declares
  `targets: KitTargetSettings` in its `KitSettings` augmentation: two packages declaring `targets` as different object
  types do not merge. core and ui declare `targets`; path-tools and rig augment only `KitTargetSettings`, and
  depend on core.

| Type | Shape |
|---|---|
| `KitSettingLeaf` | `number`, `string`, or `boolean`. |
| `KitSettingsOverrides<T = KitSettings>` | `T` with every area and leaf optional, at every depth: what a provider sets. |
| `KitSettingPath<T = KitSettings>` | The dotted path of every leaf in `T`: `'tree.typeaheadMs'`. |
| `KitSettingAt<P, T = KitSettings>` | The type of the leaf at `P` in `T`; `never` for a path `T` does not have. |

## The store

A `KitSettingsStore` reads settings by path and says when any of them changed. A provider holds one; code outside
React reads it directly.

| Member | What it does |
|---|---|
| `get(path)` | The leaf at `path`: this store's own, else the nearest ancestor's, else `undefined`. |
| `subscribe(listener)` | Calls `listener` when a leaf changes here or in an ancestor. Returns the unsubscribe. |
| `set(overrides)` | On a `WritableKitSettingsStore` only. Replaces this store's own overrides whole, and notifies only when some leaf's value changed. |

`createKitSettingsStore(overrides = {}, parent = null)` is a `WritableKitSettingsStore` holding `overrides` and
reading through to `parent` for any leaf it does not set. `NO_KIT_SETTINGS` is the store read where no provider is
mounted: it sets nothing, so every `get` is `undefined`.

- **A leaf set to `undefined` reads through** to the parent. A key is read only where the object owns it, so a
  prototype's key is never a leaf.
- **`set` compares leaves, not objects.** Overrides are flattened to their leaves and compared with `Object.is`; a new
  object holding the same leaves notifies nobody.
- **A store hears its parent only while it has listeners.** Its first subscriber subscribes it to the parent, and the
  last one leaving unsubscribes it.

## Reading a value { .react }

```tsx
import { KitSettingsProvider, useKitSetting } from '@weasel-js/react';
import { DRAG_THRESHOLD_PX } from '@weasel-js/gestures';

const dragPx = useKitSetting('gestures.dragPx') ?? DRAG_THRESHOLD_PX;

<KitSettingsProvider value={{ gestures: { dragPx: 6 }, tree: { typeaheadMs: 800 } }}>
  <App />
</KitSettingsProvider>
```

| Name | What it does |
|---|---|
| `KitSettingsProvider({ value, children })` | Sets `value` (`KitSettingsOverrides`) for everything inside. Nested providers merge: a leaf this one leaves unset reads through to the one above. |
| `useKitSetting(path)` | The leaf at `path`, typed `KitSettingAt<P>`, or `undefined` where no provider sets it; the caller falls back to its own constant. Re-renders only when this path's value changes. |
| `useKitSettings()` | The store the nearest provider holds, or `NO_KIT_SETTINGS`, for code outside React (a gesture recognizer, a canvas action) to read with `get(path)` at the moment it needs a value. |

- **A provider's `value` is compared by its leaves.** A fresh object literal each render notifies nothing unless a
  leaf changed, so `value` need not be memoized.
- **A changed `value` reaches `get` before any layout effect of the subtree runs.** The provider writes it in an
  insertion effect and tells subscribers in its layout effect, since an insertion effect may not schedule updates.
- **A provider whose parent store changes builds a new store**, and the hooks below it resubscribe to that one.
- **Read through the store, not a hook, where the value is used later.** `useKitSetting` gives the value of the
  last render; `useKitSettings().get(path)` at the moment of use sees a change that came with no render.

### Inside the engine

- **The dispatcher.** `useGestureDispatcher` holds `useKitSettings()`. The pointer channel reads `gestures.longPressMs`,
  `doubleClickMs`, `doubleClickPx`, `tapPx`, and `dragPx` at each use, and `gestures.keymapUnbound` is read as each
  input arrives, so a setting changed with no render of the host takes effect at once. A `longPress.duration` passed
  to the dispatcher wins over `gestures.longPressMs`.
- **The `kitSettings` dep.** core augments routing's `DepSchema` with `kitSettings?: KitSettingsStore`, and
  `<SceneCanvas>` fills it with the nearest provider's store, resolved at each invocation, so a provider swapped above
  the canvas reaches the next action. An action reads `ctx.deps.kitSettings?.get(path) ?? CONSTANT`.

## Core's settings

`coreKitSettingsSchema` is a group named `Canvas` holding routing's `gestureKitSettingsSchema` at `gestures`, core's
`targets` leaves, and `view`. Target sizes are in CSS px; `handlePx`, `anchorHitPx`, and `rotationDistancePx` are
before device scaling, and the chrome they size is scaled by the live pointer's target scale for paint and hit-test
alike.

| Path | Default | Range | What reads it |
|---|---|---|---|
| `gestures.doubleClickMs` | `600` (`DOUBLE_CLICK_MAX_MS`) | 50 to 2000 ms | The dispatcher's pointer recognizer; `PageTabs`. Two clicks less than this long apart make a double click. |
| `gestures.doubleClickPx` | `8` (`DOUBLE_CLICK_MAX_PX`) | 1 to 48 px | The same. The clicks must land less than this far apart. |
| `gestures.longPressMs` | `500` (`LONG_PRESS_MS`) | 50 to 2000 ms | The dispatcher's recognizer; ui's `Select`. How long a touch or pen press is held to fire a long-press. |
| `gestures.tapPx` | `8` (`TAP_THRESHOLD_PX`) | 1 to 48 px | Farthest a multitouch tap's fingers may travel. Also how close a native context menu must open to a press to count as part of it when the browser does not identify the pointer. |
| `gestures.dragPx` | `4` (`DRAG_THRESHOLD_PX`) | 1 to 48 px | The dispatcher, core's pointer drags, and ui's drags (list reorder, tree, toolbar dock, slider region, timeline key, floating panel, among others). Travel that makes a press a drag. |
| `gestures.keymapUnbound` | `'modal'` (`DEFAULT_KEYMAP_UNBOUND`) | `'modal'`, `'cascade'` | An open keymap: `'modal'` swallows a key it does not bind, `'cascade'` closes and lets it through. A keymap's own `unbound` wins. |
| `targets.handlePx` | `8` (`HANDLE_BASE_PX`) | 1 to 48 px | Selection corner-handle size and hit radius. |
| `targets.anchorHitPx` | `8` (`ANCHOR_HIT_BASE_PX`) | 1 to 48 px | Path anchor and control-point hit radius. |
| `targets.rotationDistancePx` | `24` (`ROTATION_HANDLE_BASE_PX`) | 1 to 96 px | Distance from a selection's top edge to the rotation handle. |
| `targets.segmentHitPx` | `8` (`SEGMENT_HIT_PX`) | 1 to 48 px | The segment under the pointer, through the `kitSettings` dep. Reach of a path segment being edited. |
| `targets.anchorClickPx` | `10` (`ANCHOR_CLICK_PX`) | 1 to 48 px | The `editAnchors` dep's `anchorUnder`. Radius around an anchor that a click selects it within. |
| `targets.pickTolerancePx` | `4` (`DEFAULT_PICK_TOLERANCE_PX`) | 0 to 24 px | `<SceneCanvas>`'s shape picking. Grab slop around a shape's outline; the canvas's own `pickTolerancePx` wins. |
| `targets.snapPx` | `8` (`DEFAULT_SNAP_PX`) | 0 to 48 px | The `snap` dep, for a snap source that sets no `reachPx` of its own. |
| `view.animationMs` | `250` (`DEFAULT_VIEW_ANIMATION_MS`) | 0 to 2000 ms | `useViewAnimation`. How long an animated camera move takes; `0` while the user prefers reduced motion. |

The `gestures` area is declared in routing rather than core because the dispatcher reads it, and routing sits below
core. core re-exports its type as `GestureKitSettings`.

## Each package adds its own area

| Package | Schema (group name) | Areas | What its settings govern |
|---|---|---|---|
| routing | `gestureKitSettingsSchema` (`Gestures`) | `gestures` | Pointer gesture timings and travel, and keys an open keymap does not bind. |
| core | `coreKitSettingsSchema` (`Canvas`) | `gestures`, `targets`, `view` | [Above](#cores-settings). |
| ui | `uiKitSettingsSchema` (`Components`) | `numberField`, `typing`, `params`, `tree`, `help`, `toast`, `targets`, `history` | A held stepper's repeat; whether and when a typed field writes once typing rests; per params surface (`form`, `panel`, `lab`), how long typed text waits and which controls write only the settled value; tree typeahead, hover-open, and tooltip delays; a row's help delay and icon; a toast's default duration; curve editor, slider stop, and tick snap reaches; the window in which edits undo as one step. |
| path-tools | `pathToolsKitSettingsSchema` (`Path tools`) | `targets` | The pen's anchor, handle, and close-hint dots and its close reach; the knife's vertex dot and close reach. |
| rig | `rigKitSettingsSchema` (`Rig`) | `targets` | The bone joint and weight point dot sizes. |
| kernel3d | `kernel3dKitSettingsSchema` (`3D camera`) | `orbit3d` | Orbit radians per CSS px of drag, and the dolly exponent per unit of wheel `deltaY`. |
| labkit | `labkitKitSettingsSchema` (`Lab`) | `loupe` | How far one unit of wheel `deltaY` walks the loupe's magnification. |

| Package | Types and constants it exports beside the schema |
|---|---|
| routing | `GestureKitSettings`, `DEFAULT_KEYMAP_UNBOUND` |
| core | `CoreKitTargetSettings`, `ViewKitSettings`, `GestureKitSettings` |
| ui | `HISTORY_COALESCE_MS` (`800`), the default of `history.coalesceMs` |
| path-tools | `PathToolsKitTargetSettings` |
| rig | `RigKitTargetSettings` |
| kernel3d | `Orbit3dKitSettings` |
| labkit | `LoupeKitSettings` |

- **The augmentation sits in the module that exports the schema**, and each package's root entry re-exports that
  module, so importing the package brings its area into `KitSettings`.
- **Compose areas with `mergePrefGroups`, not by spreading `children`.** core and ui both give a `targets` group, and
  `mergePrefGroups` merges groups at one key, keeping the first group's own fields; a leaf meeting anything at its key
  throws ([§12.2](02-stores.md)).
- **A store's schema paths must be the `KitSettings` paths** for a component to read them. Every package schema is
  written so, which is why one can be mounted as is or merged with the others.

## From prefs { .react }

`KitSettingsFromPrefs({ store, at?, css = false, children })`, from `@weasel-js/prefs/react`, hands a prefs store's
values to everything inside through a `KitSettingsProvider`, kept current as the store changes. With `at`, it hands
the subtree at that path (`prefValueAt`), and an empty object where there is none; without it, the store's values
whole.

- **With `css`, the same subtree is written as custom properties** into a sheet adopted by the document or shadow
  root the component renders in. The root is found from a hidden `<span>` rendered ahead of the children; the
  sheet's root selector is `:root` for a document and `:host` for a shadow root. A selector's attributes are set on
  that root's element, `<html>` or the shadow host.
- **Both are rewritten on every store change and removed on unmount.** An attribute another bridge on the same root
  also sets stays, at that bridge's value, until it unmounts too.
- **A change of `store`, `at`, or `css` rewrites the sheet from scratch.**

`kitSettingsCssOptions(at?)`, from `@weasel-js/prefs`, is the naming the bridge passes to `prefsCss`:

| Written | Name |
|---|---|
| A leaf | `--wzl-kit-` and its path in kebab case: `tree.typeaheadMs` is `--wzl-kit-tree-typeahead-ms`. With `at`, only leaves under `at`, named from below it. |
| A selector under `at`, or any selector without `at` | `data-wzl-kit-` and its path from below `at`: `kit.mode` under `at: 'kit'` is `data-wzl-kit-mode`. |
| A selector outside `at` | `data-wzl-app-` and its whole path: `mode` is `data-wzl-app-mode`. |

The `--wzl-kit-` prefix keeps kit settings clear of theme tokens, which are `--wzl-<name>`
([§1.4](../01-orientation/04-conventions.md)).

## Read from

`packages/react/package.json`, `src/index.ts`, `src/kitSettings.ts`, and `src/useKitSetting.ts` in full;
`packages/core/src/kitSettings.ts`, `kitSettingsSchema.ts`, `canvas/deps/kitSettings.ts`, and
`core/device/useTargetBasePx.ts`, and the constants and the reads of each core leaf in `core/device/targets.ts`,
`core/viewport/useViewAnimation.ts`, `canvas/SceneCanvas/useScenePickers.ts`,
`interactions/actions/defaults/segmentUnder.ts`, `domains/paths/anchorUnder.ts`, `canvas/deps/editAnchors.ts`,
`canvas/deps/snap.ts`, and `interactions/gestures/pointerDrag/pointerDrag.ts`; `packages/routing/src/kitSettings.ts`,
and the reads in `interactions/dispatcher/useGestureDispatcher.tsx`, `interactions/dispatcher/channels/pointer.ts`,
and `interactions/dispatcher/surface/longPressState.ts`; `packages/gestures/src/recognizer/thresholds.ts` and
`ui/dragThreshold.ts`; the `kitSettings.ts` of `ui`, `path-tools`, `rig`, `kernel3d`, and `labkit`, each package's
`src/index.ts` export line, and `packages/ui/package.json`; `packages/prefs/prefs/src/KitSettingsFromPrefs.tsx`, `kitCss.ts`,
and `merge.ts`; `apps/site/demos/KitSettingsDemo.tsx` (2026-12-13).

Not yet covered here, and still to be read from the source: every leaf of ui's areas with its default and range
(`packages/ui/src/kitSettings.ts`), and which component reads each.
