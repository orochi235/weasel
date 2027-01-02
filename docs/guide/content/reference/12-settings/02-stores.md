---
packages: [prefs]
---

# 12.2 Stores

A **store** (`PrefsStore`) holds the values of one schema ([§12.1](01-schemas.md)): it reads them from storage,
migrates them, repairs each against its leaf as it is read, and writes changes back behind. `@weasel-js/prefs` holds
the store and everything that reads or writes a schema's values beside it: auto and reset, the sources a params
surface draws through, blending between the options of a selector, React hooks, and the values written as CSS. It
re-exports `@weasel-js/prefs-schema` whole, so an app that opens a store imports both halves from here.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/prefs` | Everything on this page outside the two sections below, and all of [§12.1](01-schemas.md). | No React. |
| `@weasel-js/prefs/react` | [React](#react): the hooks, `usePrefsStore`, and `KitSettingsFromPrefs`. | `react` (an optional peer, `>=18`). |
| `@weasel-js/prefs/vite` | `weaselPrefsCss`, the Vite plugin serving `virtual:weasel-prefs.css` ([As CSS](#as-css)). | `vite` (an optional peer, `>=6.1`) and Node. |
| `@weasel-js/prefs/node` | `prefsFile`, a layer kept in a JSON file a person can edit. | Node. |
| `@weasel-js/prefs/edit` | The model behind a schema editor, with no React and no DOM. See [The edit entry](#the-edit-entry). | |

The package is tier `other`. Its dependencies are `@weasel-js/geom`, `history`, `paint`, `prefs-schema`, `quantity`,
`react`, `registry`, and `storage`. Only `/react` imports React or `@weasel-js/react`; the root entry's own code
touches no DOM, and `prefsCss` over `createDefaultsSource` runs in Node, which is how the Vite plugin uses it.
[§1.2](../01-orientation/02-packages.md)'s map marks the package as needing React under `/react`, and a browser.

Neighbors: schemas, leaves, conditions, units, and repair are [§12.1](01-schemas.md); storage adapters and the record
cache a store sits on are [§2.6](../02-foundations/06-storage.md); kit settings and `KitSettingsFromPrefs` are
[§12.3](03-kit-settings.md); the surfaces one schema draws on are
[§12.4](04-one-schema-every-surface.md); editing a schema is
[§12.5](05-editing-a-schema.md). Themes kept as a prefs schema are
[§11.3](../11-app-chrome/03-themes.md), and a selection as a value is [§3.16](../03-the-scene/16-selection.md). The
guide teaches stores in [Chapter 20](../../20-schemas-and-stores.md).

```ts
import { openPrefs, openPrefsSync, pref, type PrefsMigration } from '@weasel-js/prefs';
import { indexedDbAdapter, localStorageAdapter } from '@weasel-js/storage';

const schema = pref.group('', {
  view: pref.group('View', {
    grid: pref.boolean('Grid', true),
    gap: pref.number('Gap', 8, { min: 2, max: 64 }),
  }),
});

// Version 0 kept the gap at `view.gridGap`.
const migrations: PrefsMigration[] = [
  (records, auto, empty) => {
    for (const marks of [auto, empty]) if (marks?.delete('view.gridGap')) marks.add('view.gap');
    if (records.has('view.gridGap')) {
      records.set('view.gap', records.get('view.gridGap'));
      records.delete('view.gridGap');
    }
  },
];

const store = await openPrefs(schema, { storage: indexedDbAdapter, prefix: 'myapp.prefs.', migrations });
store.get('view.gap');                        // 8 while nothing is stored
store.set('view.gap', 12);                    // read at once; stored on the record cache's debounce
const stop = store.subscribe((changes) => {}); // [{ path: 'view.gap', value: 12, origin: 'local' }]
store.reset('view');                          // every leaf under `view` stores nothing again
await store.close();                          // sends queued writes

const now = openPrefsSync(schema, { storage: localStorageAdapter, prefix: 'myapp.prefs.', migrations });
```

## Opening a store

| Function | What it does |
|---|---|
| `openPrefs(schema, options)` | Reads every record under `prefix`, migrates them, and resolves with the store. Writes a migration made are flushed before it resolves. |
| `openPrefsSync(schema, options)` | The same over a `SyncStorageAdapter` (`localStorageAdapter`, a memory adapter): the store is ready on return, so a first render has values. Its migration writes are sent without waiting. |

`PrefsOptions`:

| Option | Default | Meaning |
|---|---|---|
| `storage` | | The `StorageAdapter` ([§2.6](../02-foundations/06-storage.md)). |
| `prefix` | | Prepended to every record's key: `'myapp.prefs.'`. |
| `migrations` | `[]` | `migrations[i]` takes records from version `i` to `i + 1`; the current version is `migrations.length`. |
| `validators` | | A `PrefValidator` per app-defined `kind`. One given for a built-in kind replaces that kind's own repair. |
| `blends` | | A `PrefBlend` per `kind`, for folding a split value ([Scopes and weights](#scopes-and-weights)). One given for a built-in kind replaces its own. |

- **One record per leaf**, keyed by the prefix and the leaf's dotted path, over a record cache
  ([§2.6](../02-foundations/06-storage.md#a-record-cache)). An `object` leaf is one record. A leaf with no record
  reads as its schema starts it.
- **A record is stamped** with the schema version it was written at: `{ $at, value }`. Two marks hold no value:
  `{ $at, $auto: true }` for a leaf auto where its schema starts it pinned, and `{ $at, $empty: true }` for a
  leaf pinned at nothing. The store's version is the record `VERSION_RECORD` (`'$version'`).
- **A schema `prefLeaves` refuses throws** before storage is opened. Where opening fails after that, the version watch
  and the cache are released before the error is rethrown.
- **Opening warns, once per problem**, of every condition `checkPrefConditions` finds wrong, every `scopes` problem
  `checkPrefScopes` finds, and every `list` or `map` leaf with no `item`, whose entries are stored as given.

## Reading and writing

`PrefsStore<S>` members. Paths are typed from the schema (`PrefPath<S>`, `PrefValueAt<S, P>`).

| Member | What it does |
|---|---|
| `schema` | The schema the store was opened over. |
| `get(path, read?)` | The leaf's value, repaired. Nothing stored reads its default; an auto leaf reads its `auto.value`, `undefined` where it declares none. `read` takes `at` and `weights` ([Scopes and weights](#scopes-and-weights)). |
| `set(path, value, write?)` | Stores `value`. A path with no leaf warns and is ignored. `undefined` on a leaf that may read nothing, a clearable one or one whose default is `undefined`, pins it empty; on a scoped one it clears the value it names, and clearing the last pins the leaf empty, unless it reads nothing with nothing stored. A `PrefScope` given as the value replaces all the leaf holds. |
| `batch(write)` | Runs `write`, telling subscribers once, when it ends, of every leaf it changed. Nests. Returns what `write` does. |
| `values(read?)` | Every leaf's value as a nested tree. The same object until something changes; with `at`, built for the call. |
| `unset()` | The leaves nothing is stored for. The same set until something changes. |
| `isSet(path)` | Whether anything is stored for the leaf: a value, an empty pin, or an auto mark. A mark the leaf cannot hold (auto on a leaf without `auto`, empty on one that is not clearable and has a default) counts as nothing. |
| `stored()` | Every stored record as a nested tree, unrepaired, records no leaf describes included and marks left out. Where records `a` and `a.b` both exist, the branch wins. |
| `reset(path?, write?)`, `isAtReset(path?, read?)` | See [Auto and reset](#auto-and-reset), and [Parents](#parents) for one option's. |
| `hold(values)` | Keeps every leaf in memory, with `values` over what each holds, until the release it returns runs. Nothing written meanwhile is stored, and `writable` is false. |
| `auto()`, `isAuto(path)`, `setAuto(path, next)` | See [Auto and reset](#auto-and-reset). |
| `scope(path)`, `scopes()` | See [Scopes and weights](#scopes-and-weights). |
| `subscribe(listener)` | Hears `PrefChange[]`: `{ path, value, origin }`, `origin` being `'local'` for this store's writes and `'remote'` for another writer's. Returns the unsubscribe. |
| `writable` | False while the store cannot persist: storage not yet read, written by a newer schema, or the store closed. |
| `closed` | True once `close` was called. |
| `read()`, `whenRead()`, `flush()` | The record cache's: try a failed read again now; resolve once storage has been read; send queued writes, resolving true when all landed. For a store closed before storage was read, `read()` resolves false and `whenRead()` never does. |
| `close()` | Sends the writes queued, stops hearing other writers, and resolves as `flush` does. A second call returns the same promise. |

The rules:

- **Reads repair and never write the repair back.** Each stored value reads as `repairPrefValue` makes it for its
  leaf ([§12.1](01-schemas.md#repair)), so a schema rolled back finds the original still stored. A write is stored as
  given and repaired on every read.
- **Infinities survive JSON.** A `number` holding ±`Infinity`, inside an object, list, map, or union as well, is
  stored as the string `'Infinity'` or `'-Infinity'`, which repair reads back.
- **A change made while `writable` is false still applies** for the session; one made before a late first read lands
  is persisted when it does.
- **A write after `close` changes what this store reads** and reaches neither storage nor subscribers; the first
  warns.
- **`subscribe` reports leaves, not records.** `changes` is empty when only records no leaf describes changed, and a
  selector changing is a change to every leaf split by it, followed through selectors split by other selectors.
- **A selector holding no option**, as an enum defaulting to `undefined` does, selects none: what it splits reads the
  shared value.

## Migrations

`PrefsMigration` is `(records, auto?, empty?) => void`. `records` maps leaf paths to values at the migration's own
version; it renames, transforms, or deletes entries in place, and may replace or mutate values. `auto` holds the paths
marked auto at that version and `empty` those pinned empty; a migration renaming a leaf renames it there too. The store
always passes both sets.

- **Each record migrates from its own stamp**, one step at a time, so a record already at the current version is left
  alone and one an older writer left is caught up whatever the version record says. A record with no stamp, from a
  build that wrote none, is read as being at the stored version.
- **Every record a migration leaves is written back** stamped with the version reached; one it removed is deleted. A
  path left in `records` is written as its value, and one left in both mark sets as auto.
- **An open stamps records that needed no migration and carry no stamp.**
- **Storage stays read, and stops being written,** with a warning, where the version record is not a whole number
  0 or above, where any record or the store is newer than `migrations.length`, or where a migration throws (the
  records stay unmigrated).
- **Other writers are watched.** A record another tab leaves is migrated from its stamp as it arrives. A version past
  this build's, heard even where this cache's own write overruled it, stops persisting. A version record deleted, a
  cleared store, is written back.

## Auto and reset

A leaf that declares `auto` ([§12.1](01-schemas.md#what-a-leaf-carries)) can be **auto**: unpinned, reading what its
owner computes, else its `auto.value`, never its default. One without `auto` is always pinned. These functions say
what auto and reset mean once, for a store, a form, and a lab's controls alike.

| Store member | What it does |
|---|---|
| `auto()` | The leaves now auto. The same set until something changes. |
| `isAuto(path)` | Whether the leaf is auto now. |
| `setAuto(path, next)` | `true` unpins; `false` pins at the value it reads now. Where that is `undefined`, a leaf that is clearable or whose default is `undefined` is pinned empty, and any other is pinned at its default. On a leaf that cannot be auto it warns and does nothing. |
| `reset(path?)` | Stores nothing for every leaf at or under `path` (all, with none or the root's, `''`): auto where its schema says `auto.on`, else at its default. A path with no leaf under it warns. |
| `isAtReset(path?)` | Whether every leaf at or under `path` (all, with none or the root's, `''`) already is as `reset` leaves it, under any selection, every scope member included. |

| Function or value | What it answers |
|---|---|
| `AUTO`, `Auto` | A unique symbol written at a leaf's path to unpin it, and its type. labkit's `auto` sentinel is this symbol. |
| `prefCanAuto(leaf)`, `prefStartsAuto(leaf)` | Whether a value-holding leaf declares `auto`; whether it says `auto: { on: true }`. |
| `prefAutoValue(leaf, computed?)` | `computed` where it is not `undefined`, else `auto.value`. |
| `prefResetOf(leaf)` | A `PrefReset`, `{ auto, value }`: what a reset makes of it. |
| `prefStoredReset(leaf)` | What a holder keeping no auto state writes to reset it: `undefined` for a leaf with an `encoding`, else its default. |
| `prefIsAtReset(leaf, { auto, value })` | Whether it already is at its reset. `auto` undefined means the surface keeps no auto state. |
| `prefResets(node, at, alias?)` | A `PrefResetEntry` (`path`, `leaf`, `auto`, `value`) for every leaf a reset of a leaf, group, or section reaches. Readouts and valueless leaves are left out; an alias follows `alias` to its target. |
| `prefNodeAt(root, path)` | The leaf, group, or section at a path as `prefResets` builds paths: a section's key adds nothing. `''` is the root. |
| `LeafReading<T>` | What a surface reads at a path: `value` as shown, `each` (one per target), `mixed`, and `auto`, undefined where it cannot be auto here. |
| `readingIsAtReset(leaf, reading)` | Whether a reset would leave every target as it is. A mixed reading never is; a readout always is. |
| `resetPlan(node, path, read, isAtReset?, alias?)` | The `ResetWrite[]` (`path`, `leaf`, `value`) that put a node back. `read` answers `undefined` for a leaf no reset reaches (one an `enableIf` disables). A leaf already at its reset is left out. `value` is `AUTO` where the leaf starts auto and the surface keeps auto state, else `prefStoredReset`. |
| `resetPlans(root, paths, read, isAtReset?)` | `resetPlan` for each path under `root`. |

## Sources

A **source** (`PrefsSource`) is where a params surface reads and writes its leaves: a form's values, the selected
nodes, a lab's config. Every surface draws and resets through one, so what a reading, a write, auto, and a reset mean is
answered once. It needs no React.

| Member | What it does |
|---|---|
| `schema`, `over?` | What it edits, from its root; and the schema a form's aliases point into, where a path `schema` lacks is found. |
| `valueAt(path)` | A `LeafReading`. |
| `write(path, value, options?)` | Writes into every target. `AUTO` unpins a leaf that can be auto. `options.draft` marks a value an edit passes through, as a slider's drag does, kept out of undo where the surface can. |
| `update(path, fn, options?)` | Writes what `fn(prev, siblings?)` derives from each target's own value: what `write` cannot do across targets that differ. |
| `autoAt(path)`, `setAuto?(path, next)` | Whether the leaf is unpinned, `undefined` where it cannot be auto here; and the toggle, absent on a source with no auto state. |
| `stateAt(path)` | A `PrefLeafStatus`: `shown`, `enabled`, and `active` (an `activeIf` holds). `FREE_LEAF_STATUS` is a path no condition reaches. |
| `isAtReset?(path)` | For an owner holding more than `valueAt` shows, as a store's scoped value does. Absent, the value shown decides. |
| `reset(paths)` | Puts each leaf or group back, as one step. |

| Factory | Over |
|---|---|
| `createValuesSource(schema, get, set, options?)` | One values map, read through `get` each time, so a host keeping it in a store hands out one source for good. A leaf holding nothing shows its default; `update` starts from the value shown. |
| `createRecordSource(leaves, values, onChange, { mixed?, stateAt? }?)` | Values keyed by whole dotted paths (`{ 'tools.size': 3 }`), for a standalone bar or one control. Read as held, with no default put in. No auto. |
| `createSelectionSource(input)` | Several targets, each holding its own value: `valueAt` gives one value per target and `mixed` where they differ, a write lands in each as one undo step. No auto. Returns a `SelectionSource`, which adds `resetAs(paths, label)` naming the undo step. |

`ValuesSourceOptions`: `auto` (the paths unpinned), `onAutoChange` (without it no leaf is auto here), `canAuto`
(default every leaf that opts in), `mixed`, `onReset` (an owner that resets a leaf itself, as a store storing nothing
for it does; otherwise the plan is written), `stateAt` (default `FREE_LEAF_STATUS`), `over`, and `isAtReset`.
`SelectionSourceInput` takes `leaves`, `read(path)` (each target's held value, in selection order), `shown` (default
`prefValueOrDefault`), `write(path, next, options?)`, `reset(plan, label)`, and `stateAt`.

The reset policy every source runs: `resetReader(source)` reads nothing for a disabled leaf; `sourceResetPlan(source,
paths)` is the plan, one write per leaf where paths overlap; `sourceIsAtReset(source, path)` is whether that plan is
empty; `sourceLeafIsAtReset(source, path, leaf)` is a row's own reset state, disabled or not;
`sourceRootAt(schema, over, path)` is the schema a source finds the node at `path` in, `over` where `schema` holds
nothing there or only an alias, so an alias at its target's own path does not hide the target; and
`writeResetPlan(plan, write)` runs a plan through `write`. `sharedReading(each)` folds several targets' values into one
reading, a target holding nothing agreeing with one holding `undefined`.

## Scopes and weights

A leaf with `scopes` keeps its value separately per option of a selector, stored as a `PrefScope`
([§12.1](01-schemas.md#scoped-prefs)). The store reads it under the selectors' own values unless told otherwise.

| Call | What it does |
|---|---|
| `get(path, { at })` | Reads with each selector `at` names set to the option given. A selector path itself reads that option. An admitted selector has an option only where `at` or `weights` gives one. |
| `get(path, { weights })` | Reads the members folded by weight, which is what a transition between options shows. A selector `weights` leaves out keeps its own value, or `at`'s. |
| `set(path, value, { at })` | Writes the member `at` names, the rest at the selectors' own values, rebuilding what is stored in the shape `scopes` declares. |
| `values({ at })` | The whole tree read under `at`. |
| `scope(path)`, `scopes()` | What a split leaf holds, each member repaired; and every split leaf's, by path, the same map until something changes. |

- **Folding.** No members reads the leaf's default, and one member itself. Otherwise a negative or NaN weight counts
  as none; where any weighs `Infinity`, those alone count equally; where none weighs anything, all do. Then the
  kind's `PrefBlend`, `(members, leaf) => value`, folds them.
- **`PREF_BLENDS`** holds the built-in blends: `number`, linear, held to the members' range; and `color`, mixed in
  OKLCH. Every other kind, and a number or color that will not parse, takes its heaviest member, a tie going to the
  option its selector lists first.
- **A stored scope by a selector the schema no longer declares** still reads, until its first write rebuilds it; one
  split by a selector the schema lacks, or by one twice, reads as nothing stored.
- **`checkPrefScopes(schema)`** is every problem with a schema's `scopes`, its `admits`, and the split values it
  writes (a `defaultScope`, an `auto.value`, a value a closed list proposes), as `PrefScopeProblem` (`code`, `at`,
  `path?`, `problem`). Codes: `valueless`, `no-leaf`, `not-enum`, `encoded`, `clearable`, `auto` (an enum that can be
  auto with no option as its `auto.value`), `split`, `twice` (a selector listed twice, or met twice on the way to one
  value), `default` (a split value split by a selector `scopes` does not name), `per` (a closed list naming no option),
  and `admits` (the root admits a pref).

`createWeightAxes(options)` lays weights out as numbers, the `axes` `@weasel-js/animator`'s `createTarget` takes
([§8.3](../08-motion/03-targets-and-holds.md)). `options` maps each selector to its options; a `PrefWeightAxes` has
`count`, `names` (`<selector>.<option>`), `paths` (`[selector, option]`), `to(weights)`, where an option left out reads
0, and `from(axes)`, where an option outside `options` is dropped.

### Parents

An option can follow another: holding no value of its own, it reads its nearest ancestor's that does, then the shared
value. An `enum` selector's options name their `parent`, an option or one of the enum's `groups`
([§12.1](01-schemas.md#scoped-prefs)). For a selector the schema admits, the store's `lineage` option gives, by the
selector's path, a function from an option to its parent, or `{ parentOf, subscribe }` where the parents change while
the store is open. One that throws, or answers the option itself, gives no parent, with a warning.

| Call | What it does |
|---|---|
| `at: { [selector]: PREF_ELSE }` | Names the shared value, in a read, a write, or a reset. An enum's group is named as an option is. |
| `origin(path, read?)` | A `PrefOrigin`: `from`, one of `'value'`, `'proposed'`, `'default'`, and `'auto'`; `at`, the option that supplied the value for each selector met; and the `layer` that did, in a store of several. |
| `overrides(path, selector, read?)` | The options below the one read that hold a value of their own. |
| `reset(path, { at, cascade })` | Puts one option back, so that it follows again. With `cascade`, every option below it too; a list of selectors cascades along those alone. `set` takes `cascade` as well. |
| `resetReading(path, read?)` | The value and the origin a reset would leave. |
| `chainOf?.(selector, option)` | The option, then each ancestor, nearest first. Absent where no selector has parents. |

- **An edit at one option changes only it and those that follow it.** Every other reads what it did.
- **A closed list** is passed over by the walk for each option it leaves out: a write there goes to the nearest
  ancestor the list names.

### Unit scopes

Unrelated to scoped prefs: a **unit scope** is a `@weasel-js/quantity` `UnitScope`, the unit system a scene node's
lengths are shown in ([§2.5](../02-foundations/05-numbers-with-units.md)). `unitScopedPrefUnit(scopes, opts?)` requires a chain starting with the root scope, as returned by
`sceneUnitScopes`. It is the
`PrefLinearUnit` of a length stored in world units and shown in the innermost scope's system (`opts`: `measure`,
`'length'` by default or `'position'`, which adds the scopes' offsets, `display`, default the system's base, `places`, `suffix`, `compact`). `prefLeafInUnitScopes(leaf, scopes)` gives every `number`
leaf with a `measure` and no `unit`, its own or inside an object, list, map, or union, that unit; it returns
the same leaf where nothing changes.

## Layers

`openPrefs`, `openPrefsSync`, and `usePrefsStore` take `PrefsLayersOptions` in place of `storage` and `prefix`:
`layers`, nearest first, and `writes`, the one a write goes to that names none, required where more than one can be
written. Each `PrefLayer` has a `name`, a `label`, and either `storage` with a `prefix` and `readOnly`, or `values`, which
nothing writes to. The first layer holding a value for what is read answers, and the schema where none does. Each is
migrated by itself, from its own version.

| Member | What it does |
|---|---|
| `layer`, in `read` or `write` | Reads as if the layers nearer than it weren't there; writes or resets in it alone. |
| `layers()`, `writes` | What each layer is now, a `PrefLayerInfo`; and the name of the one a write goes to that names none. |
| `holding(path, read?)` | The layers with a value for the leaf, nearest first. |
| `blocked(path, read?)` | A `PrefBlock`: why a write would be refused. `undefined` where it would not be. |
| `lock(paths, { layer })`, `unlock` | Locks leaves or groups against every other layer, for a layer opened with `canLock`. |
| `setLayer(name, source)` | Gives a layer other storage or values, or none for `undefined`. Writes queued go where they were made for. |
| `beforeSetLayer(heard)` | Calls `heard` just before `setLayer` changes a layer, while a write still goes where it did. Returns what stops it. |

- **A leaf's `layers`** names the only ones that may hold it.
- **A write stores only the option it names**, and nothing of `defaultScope`, an auto value, or another layer.
  `undefined` pins the leaf empty in that layer, hiding those behind it.
- **A reset gives nothing back** for what it takes away: the leaf reads what lies behind. `isAtReset` is whether the
  layer holds anything to take.
- **A locked leaf** is read from the locking layer and those behind it. What nearer layers hold stays stored. Of two
  that lock one leaf, the farther holds the lock. It is a rule the store keeps, not security.
- **A `hold`** keeps every layer in memory, its locks too, and a held value is read whatever the layers lock. A layer
  `setLayer` replaces meanwhile is read once the hold ends.

`prefsFile(path, { watch? })`, from `@weasel-js/prefs/node`, is storage in a JSON file a person can edit. A record is
written under its path, with no stamp while the file's `$version` says enough. The file is read again as it is saved. A
write is made to what the file then holds, and leaves alone what the store does not know. One that does not parse, or
that can't be migrated, is left as it is, with a warning, and what was written waits.

`usePrefsState(store, { layer, scope })` binds its `form` to one layer, one option of a selector, or both: `scope` is a
`PrefsScopeOptions`, `{ selector, option?, label?, sharedLabel? }`. The binding's `layer` and `scope` say, for each row,
whether the value is its own, where it comes from, what a reset would read, and why it can't be edited. `prefScopeCounts(store,
{ selector })` is how many prefs hold a value of their own at each option, for a picker of them.

## React { .react }

From `@weasel-js/prefs/react`.

| Name | What it gives |
|---|---|
| `usePref(store, path)` | `[value, set]` for one leaf. `set` takes a value or `(prev) => next`. |
| `usePrefGroup(store, path)` | `[values, set]` for a group: its values as one object, typed `PrefValuesOf` of the group, and a setter taking a `PrefGroupPatch` that writes each leaf the patch names. An `object` leaf's patch is merged field by field into what it holds; a key naming neither leaf nor group warns. |
| `usePrefsState(store, options?)` | The whole store as state: `values`, `set`, `unset`, `auto`, `stored`, `reset`, `setAuto`, `scopes`, `setAt`, and `form`, a `PrefsFormBinding` under `PrefsForm`'s prop names: `<PrefsForm {...form} />`. `options` binds the form to one scope or [layer](#layers). |
| `usePrefToggle(store, path)` | A `PrefToggleBinding`, `{ isSelected, onChange, disabled? }`, for a boolean leaf, to spread on a `Checkbox` or `Switch`. |
| `usePrefChoice(store, path)` | A `PrefChoiceBinding`, `{ value, onChange, disabled? }`, for a leaf displaying a string or number, to spread on a `SegmentedBar`, `RadioGroup`, or `CycleButton`. `value: null` means no selection. `onChange(null)` clears a clearable leaf. |
| `usePrefsStore(schema, options)` | A store open while the component is mounted ([below](#a-store-per-component)). |
| `KitSettingsFromPrefs` | Hands the store's values under `at` to `KitSettingsProvider`, and with `css` writes them as `--wzl-kit-*` properties. [§12.3](03-kit-settings.md). |

`usePrefToggle` and `usePrefChoice` show the value through the leaf's `encoding` and write through it, and show the
default where the store reads nothing, so a control is never handed `undefined`. `disabled` is there while the store
would refuse a write to the leaf ([`blocked`](#layers)). `PrefControlPath<S, V>` is the paths of `S` whose leaf shows a `V` in its control, which types their `path`; `PrefPathHolding<S, V>` is those whose leaf
stores a `V`. `PrefControlValue<L>` is the value a control over the leaf `L` works in, and `PrefChoiceValue<L>` adds
`null` where the leaf can hold no selection.

### A store per component

`usePrefsStore` opens its store during the first render, so that render has values, and closes it with its writes
sent when the component unmounts. It takes `UsePrefsStoreOptions`: `PrefsOptions` over a `SyncStorageAdapter`.

- **Components naming the same `storage`, `prefix`, and `schema` share one store**, which closes when the last
  unmounts. A store a component closes itself is replaced at each holder's next render.
- **Different schemas over one `storage` and `prefix` each get a store over the same records**: a write through one
  is read by the others at once, and each hears it as `local`. They must pass the same `migrations`, which run once,
  when the first opens.
- **`storage` and `schema` are compared by identity**, `prefix` by value, so keep the first two out of the render body.
  A change to any of the three returns the store for the new three. `migrations` and `validators` are read when a store
  opens; a change to either alone opens nothing.
- **Closing waits a microtask**, so StrictMode's and fast refresh's remount in the same tick keeps the store.

## As CSS

`prefsCss(store, options?)` writes a store's values as CSS custom properties. The first block sets every leaf on the
root, a split leaf at the member its selectors name with nothing stored and an auto one at its `auto.value`. A block
follows for each choice of options some value tells apart, matched by a `data-` attribute per selector on the same
element, and each selector is written under each of its own options. Every block is inside `:where()`, so a rule of the
page's own wins; blocks naming more selectors come later.

| Kind | Written as |
|---|---|
| `number` | In its display unit, with the unit's CSS suffix where the unit has one, else bare. Not finite: left out. |
| `boolean` | `1` or `0`. |
| `color` | As held, unless its text could end its rule or leaves a bracket open. |
| `enum` | The option as an identifier, quoted where it is not one or is a CSS-wide keyword. Left out with an `encoding`. |
| `string` | Quoted. |
| Any other | Left out, unless `options.value` writes it. |

| `PrefsCssOptions` | Default | Meaning |
|---|---|---|
| `root` | `':root'` | The selector of the element the properties are set on and the attributes read from. `':host'` writes `:host([…])`, as a shadow root's sheet needs. |
| `property(path, leaf)` | `--` and the path, each `.` and capital turned to `-` (`look.gridGap` is `--look-grid-gap`) | The property name, or `null` to leave the leaf out. |
| `attribute(selector)` | `data-` and the path, spelled the same way | The attribute a selector's option is read from. |
| `value(value, leaf, path)` | | The CSS text, `null` to leave it out, `undefined` for the kind's own. |

Where two leaves' properties or two selectors' attributes come out the same name, the first keeps it and the other is
left out, with a warning. `prefsCssAttributes(store, { attribute }?)` is each selector's attribute and the option the
store has it at: what to set on the root element for the blocks to match.

`prefsCss` reads a `PrefsCssSource` (`schema`, `values`, `scope`, `get`), which any `PrefsStore` is.
`createDefaultsSource(schema)` is one at the schema's defaults, a split default by its `defaultScope`, so
`prefsCss(createDefaultsSource(schema))` is a schema's sheet with no store. `kitSettingsCssOptions(at?)` is the naming
`KitSettingsFromPrefs` uses: only leaves under `at`, as `--wzl-kit-…` named from below `at`, and a selector outside
`at` as `data-wzl-app-…`.

`weaselPrefsCss({ schemas, css? })` from `@weasel-js/prefs/vite` serves `virtual:weasel-prefs.css`: each schema's
`prefsCss` at its defaults, in the order `schemas` lists them, through Vite's CSS pipeline. `schemas` maps a module
path, from Vite's root, to the name it exports its `PrefGroup` under; a module exporting none under that name throws.
Schemas load in Node through Vite, so they may be TypeScript, and in dev a change to a schema module or anything it
imports rewrites the sheet. Their imports resolve under the app's own client conditions, so a package gives the sheet
the export it gives the app, its `browser` one where it has one. A module that needs a browser as it loads (one that
reads `window` at its top level) throws, naming the schema and that module. A CommonJS package loads the packages it
requires under Node's conditions.

```ts
// vite.config.ts
import { weaselPrefsCss } from '@weasel-js/prefs/vite';
export default { plugins: [weaselPrefsCss({ schemas: { './src/prefs.ts': 'SCHEMA' } })] };

// main.ts
import 'virtual:weasel-prefs.css';
```

## Tags

A leaf carries the `tags` of every group and section above it, outermost first, then its own
([§12.1](01-schemas.md#what-a-leaf-carries)). `prefLeavesTagged(schema, tag)` is the leaves carrying `tag`, by path in
schema order; `prefLeafTags(schema, path)` is one leaf's tags, empty for a path that names no leaf. Both take a group
or a section.

## The rest of the root entry

| Name | What it does |
|---|---|
| `checkPrefCondition(condition, schema, site?, over?)` | Every `PrefConditionProblem` (`code`, `path?`, `problem`) in one condition. `site` (`PrefConditionSite`: `within`, `itemShowIf`, `group`) says where its node sits. A path no leaf of `schema` holds is held to `over` too. |
| `checkPrefConditions(schema, over?)` | The same over every condition in a schema, as `PrefSchemaConditionProblem` (adding `at` and `field`), in schema order. Codes: `malformed`, `no-leaf`, `no-value`, `value`, `option`, `never`, `item-show`, `no-item`. |
| `mergePrefGroups(name, ...groups)` | One group holding every child of `groups`. Groups at one key merge, the first's own fields kept; a leaf meeting anything at its key throws. Admits what any of them admits. |
| `orderPrefGroup(group, order, path?)`, `resolveOrder(keys, stored, missing)`, `resolveOrder(items, stored, missing, keyOf)`, `PrefOrder` | A group reordered by stored key orders per container path, each `actions` leaf given its `order`, unchanged subtrees returned as the same objects; and one list's order, a stored key that no longer exists dropped and a missing one placed by `'schema'` or at the `'end'`. `keyOf` orders items by key; items sharing one are all kept, together where a stored key names them. `resolveOrder` is `prefs-schema`'s. |
| `prefTabRuns(items, isTab, draws?)`, `PrefTabRun` | `items` with each run of neighboring tabs folded into one step; an item `draws` rejects is left out without ending a run. A run's `first` is its first tab, drawn or not, to key the strip by. |
| `pairRuns(items, leafOf)`, `PairRun` | `items` as the rows they draw, the leaves a `pair` names joining the row of the leaf naming them where they are neighbors. |
| `prefFitsHeading(leaf)`, `prefHeadingKey(node)` | Whether a leaf's control fits in a heading (a built-in `boolean` or `enum` that cannot go auto); the key of the first leaf marked `heading` that fits, `undefined` for a node with no name. |
| `PREF_KIND_TRAITS`, `prefIsCompound(leaf)`, `prefDrawsSeveral(leaf)` | Each built-in kind's `PrefKindTraits`: `compound` (`object`, `list`, `map`, `union`), and `several`, those four plus `quantity`, `action`, and `actions`. A registered kind is what it registered; any other app-defined kind is neither. |
| `namedPrefType(name, leaf)` | `leaf` with `type: name`, which a schema editor prints in place of its literal. |
| `createAliasTargets(over, judge, { showHidden?, markHidden? }?)` | `PrefAliasTargets`: what a surface's alias rows read of the schema they point into, conditioned by that schema's own conditions on first use. |

## The edit entry

`@weasel-js/prefs/edit` is the model behind a schema editor: edits to a schema's tree, keys, and value paths, a leaf's
kind and attributes, printing a schema and diffing two, an asset set and its codec, drafts and their history, and a
condition's rows and flow. It has no React and no DOM. It is [§12.5](05-editing-a-schema.md).

## Read from

`packages/prefs/prefs/package.json`, `README.md`, `src/index.ts`, `src/react.ts`, and `src/open.ts`, `store.ts`,
`storeWrites.ts`, `snapshot.ts`, `merge.ts`, `repairedOverrides.ts`, `migrate.ts`, `stamp.ts`, `autoReset.ts`,
`defaultsSource.ts`, `sources/prefsSource.ts`, `sources/policy.ts`, `sources/valuesSource.ts`,
`sources/selectionSource.ts`, `blend.ts`, `weightAxes.ts`, `scopedUnit.ts`, `pair.ts`, `aliasTargets.ts`, `hooks.ts`,
`prefBindings.ts`, `usePrefsStore.ts`, `KitSettingsFromPrefs.tsx`, `css.ts`, `kitCss.ts`, `hostAttributes.ts`,
`vite.ts`, `tags.ts`, `heading.ts`, `order.ts`, `tabRuns.ts`, `kinds.ts`, `type.ts`, and `splitCheck.ts` in full; the
exported signatures and doc comments of `conditionCheck.ts` and `edit.entry.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: how `set` rebuilds a split value in its declared shape
(`writeDeclared` in `@weasel-js/prefs-schema/internal`), how a selector split by another resolves (`resolveSelection`
in `snapshot.ts`), and the full rules behind each `checkPrefCondition` code.
