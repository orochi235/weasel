# Prefs: one store over several sources

Status: approved by Mike, 2026-12-25. Joins the approved `2026-12-24-prefs-lineage-design.md` ("the lineage spec"), which is not
built yet. The two are built together, lineage first. "Changes to the lineage spec" below lists what this alters there.

## Intent

A store holds one set of records over the schema's defaults. So a deployer can't change a default without editing the
schema, a launch flag can't win for one run, a document or a project can't carry its own settings, nothing can be locked,
and a setting that belongs somewhere else (a server, this device) has to be copied in and out by hand. Mike, 2026-12-25: "yes,
let's add whatever combination of the two is good. that should let us remove some hand-rolled layer logic in other projects, right?"

**Lineage says what a value applies to; a layer says who set it.** An option follows its parent within one set of
records. Layers are several sets of records, each with its own owner and storage, the nearest one that has a value winning.
To tell which a case needs: if one screen should list everyone who differs, they are options. If each has a file or an
owner of its own, they are layers.

## What it should replace

Read on 2026-12-25:

| Where | By hand today | Becomes |
|---|---|---|
| skulkr `src/stops.mjs`, `src/agentTable.mjs` | built-in, then the machine's file, then a repository's; the agents table adds one command's flags in front | repositories are options (lineage); the flags are a layer |
| skulkr dashboard `GatesTab`, `AgentsTab`, and their hooks | a switch between all and one, who differs, follow again | `PrefsForm` with a scope (the lineage spec) |
| skulkr dashboard `repoStorage.ts` | a storage adapter that renames keys so some prefs are kept per repository | a layer replaced as the repository shown changes |
| skulkr dashboard `laneStorage.ts` | an adapter that sends some prefs to a server and mirrors them locally | a layer over the server, which those leaves name |
| kouhai `outlets/web/src/prefs.ts`, `syncLedgerPrefs` | two prefs copied both ways between the browser and the ledger | the same |
| transom `server/settings.ts`, `shared/repoSettings.ts` | built-in, environment, the wall's file, a repository's file, flags, spread over two processes | layers, as far as each process sees them |

It does not replace: skulkr's rule that at least one gate stays on, its rule that a model never follows a row on another
harness, or transom refusing a whole file for one bad key. alpo, emilia, guvna, and brainhouse each read one file, so they
have no layering to remove.

## Goals

1. A store reads through an ordered list of layers, each with its own storage or fixed values.
2. A leaf can say which layers may hold it. That covers "this device only", "this session only", and "the server's".
3. A layer the app trusts can lock a leaf or a group against every other layer.
4. The store says which layer a value came from, and can write to, reset, and read from a named one.
5. `PrefsForm` can edit one layer, showing what comes from elsewhere, what is overridden, and what is locked.
6. A Node process can keep a layer in a JSON file a person can edit.

**Done when** a test each reproduces `repoStorage.ts`, `laneStorage.ts`, `syncLedgerPrefs`, and skulkr's gates (flags, one
repository, all repositories, built in) with no layering code of its own, and a story edits two layers of one schema with a
locked row.

**Not goals:** validating a file and reporting its bad keys (a separate gap; `errors` stays the app's to fill); parsing
flags, the environment, or YAML; encrypting secrets; merging the entries of a list, map, or object across layers; locking one
option of a scoped pref; converting the other projects, which each get their own change once this is released.

**Must not happen:** a store with one layer reading, writing, storing, or costing anything different from today; a write
landing in a layer nobody named or chose; an unlocked layer's stored value being deleted because a lock hid it; a project's
file locking a user's setting without the app having allowed that.

## Approaches

- **A. Layers, each with lineage inside it (picked).** The nearest layer answers in full, up to its shared value, before the
  next is asked. A flag or a project's rule therefore wins outright, and a lock is easy to state. Its cost: a project's shared
  value hides a user's value for one option.
- **B. The most specific option first, across layers.** The user's `weasel` value beats the project's shared one. But a
  launch flag then loses to any saved specific value, and a lock needs an exception to every read.
- **C. Lineage alone, with every source an option.** One mechanism, but one set of records: no separate files, owners, or
  locks.
- **D. Layers alone, with every option a layer.** The lineage spec turned this down: a pref couldn't say which selectors it
  varies by, and regrouping would touch several stores.

## Declaring layers

```ts
openPrefsSync(SCHEMA, {
  layers: [                                                     // nearest first
    { name: 'flags', values: { 'gates.max': 12 } },             // fixed, never written
    { name: 'project', storage: projectFile, prefix: '', canLock: true },
    { name: 'user', storage: localStorageAdapter, prefix: 'app.prefs.' },
    { name: 'shipped', values: deployerDefaults },
  ],
  writes: 'user',
  lineage: { where: parentOf },
});
```

- `storage` and `prefix` at the top, as now, are one layer named `user`. The two forms can't be mixed.
- `values` is keyed by leaf path. A layer with storage may be `readOnly`.
- `label` is what the form calls the layer. It defaults to the name.
- `writes` names the layer a plain `set`, `setAuto`, or `reset` goes to. With more than one writable layer it is required,
  and opening without it throws: a guess would put a user's click into a shared file.
- Names must be unique. The schema's own defaults lie behind every layer and have no name.

**A leaf's `layers`** lists the names of those that may hold it; unset, all may. The others are never read or written for that
leaf. The list is also where a plain `set` goes: the first layer in it that can be written, instead of `writes`. Reading keeps the
store's order whatever order the leaf lists.

```ts
order: pref.enum('Order by', 'asked', [...], { layers: ['ledger'] }),   // the server's alone
```

So `layers: ['repo', 'user']` writes to the repository shown, and to the user's while none is. A leaf naming no layer the store has
warns once and is held in none, so it reads its default. A session-only setting names a layer over a memory adapter.

`createPrefsStore`, `openPrefs`, `openPrefsSync`, and `usePrefsStore` take these. `usePrefsStore` shares a store between components
that pass the same `layers` array, which must be a constant as the schema is.

## Reading

A leaf's layers are asked in order, starting from the farthest one that locks it if any does. Each is asked the lineage spec's
question, the option and then each ancestor and then the shared value, and the first with a value answers. The schema is last.

- **A value the schema proposes** (a closed list's, or `defaultScope`'s) still stops the walk, as it does in the lineage spec: a
  layer whose walk reaches the proposing option without a value has nothing to say, and the next layer is asked. If none
  answers, the proposal is the value.
- **A plain value** for a scoped pref answers for every option, as it does today.
- **Auto stays a state of the whole leaf**, as the lineage spec has it. The nearest layer with any record of the leaf decides: an auto
  mark makes it auto; a value, even for one option, makes it pinned everywhere, and auto marks farther back are passed over.
- **A leaf pinned empty** is answered: it reads nothing.
- **Objects, lists, maps, and unions** are one value: the nearest layer's is taken whole.
- **A stored value equal to the one the schema proposes** is still that layer's answer, and its origin is `value`. (The lineage spec's
  rule that it counts as proposed is kept for a store with one layer, which copies proposals into records.)
- **A value that no longer fits the schema** counts as not there: the walk goes on to the option's parent, the shared value, then the
  next layer. One that can be repaired, such as a number past its bound, still answers. A store with one layer repairs as it does today.
- **Selectors** are read through all the layers first, and that current option is used everywhere `at` doesn't name another,
  reads and writes of a single layer included. So a form on one layer edits the option it shows.
- **Weighted reads** resolve each option this way, then blend as now.

`get` and `values` take `layer`, which reads as if the nearer layers weren't there: the machine's value beside a repository's, or
what a row would read after a reset.

`scope`, `scopes`, and `held` values stay one `PrefScope` per leaf: what the layers amount to together. Building that when a
snapshot is built, rather than walking layers on each read, leaves every reader as lineage leaves it (the CSS, conditions,
split rows, and per-frame weighted reads).

## Writing

`set(path, value, { at, layer })` and `reset(path, { at, cascade, layer })` act on one layer; `setAuto`, `isAtReset`, `isSet`, and `overrides`
take `layer` too. `reset` clears that layer's value, so the leaf reads whatever lies behind it.

- **A write stores the option it lands on and nothing else.** An option of an outer selector is still written whole, not split
  further by the next selector, as today. Today a leaf's first write copies its whole `defaultScope` into the record. In a store with
  more than one layer it doesn't, or a nearer layer would hide a farther one for options nobody touched. With one layer it still
  does, so what is stored doesn't change. The cost: a leaf edited while its store had one layer holds that whole copy, and hides a
  layer added behind it until the leaf is reset.
- **A write that nearer layers hide** is stored, and what `get` returns doesn't change. If the write named no `layer`, it warns
  once per path in development, since a control that does nothing looks broken.
- **A layer not read yet, or written by a newer schema,** takes writes as a store does today: they hold for the session, and those
  made before a late read are saved once it lands.
- **A refused write** changes nothing and warns once. `store.blocked(path, { layer })` says why beforehand:

```ts
type PrefBlock =
  | { why: 'locked'; by: string }   // the layer holding the lock
  | { why: 'layer' }                // the leaf's `layers` leaves this one out
  | { why: 'readOnly' }             // fixed values, or a layer opened `readOnly`
  | { why: 'empty' };               // `setLayer` left it with no storage
```

## Locks

`lock(paths, { layer })` and `unlock(paths, { layer })` take leaves or groups. A layer's locks are one record, `$locks`, a list of
paths, so a file can carry them; a `values` layer takes `locks` beside its values.

- **Reading:** layers nearer than the lock are skipped for that leaf. If the locking layer has no value, what lies behind it answers.
- **Writing:** every layer but the locking one refuses, those behind it included. A user's edit behind a project's lock would change
  nothing they can see, or would move a value the project froze.
- A lock reaches only leaves its layer may hold.
- Of two layers locking one leaf, the farther holds the lock.
- Only a layer the app opened with `canLock` can lock. Another's `$locks` is ignored with a warning, so opening someone's
  project can't freeze your settings.
- What other layers hold stays stored, and is read again once the lock goes.
- A migration is handed the locked paths of its layer as a set, beside `auto` and `empty`, so renaming a leaf can rename its lock.
  `$locks` is never handed over as a pref's record.

A lock is a rule the app keeps, not security: anyone who can write the records can remove it. The README says so.

## Where a value came from

The lineage spec's `origin` gains the layer:

```ts
interface PrefOrigin {
  from: 'value' | 'proposed' | 'default' | 'auto';
  at: PrefSelection;
  /** The layer that answered. Absent where the schema did. */
  layer?: string;
}
```

`store.holding(path, { at })` lists the names of the layers with a value for that leaf, nearest first, including hidden and
locked-out ones. `store.layers()` lists each layer's name, label, whether it can be written now, and what it locks.

## Layers that change

- `store.setLayer(name, source)` replaces a layer's storage or values, keeping its place, name, and `canLock`; `undefined` empties it.
  That is how a document opens or the repository shown changes. Writes queued for the old storage are still sent there.
  Subscribers hear once, of each leaf whose current value changed.
- **Storage that can't be read at once** is allowed in `openPrefsSync` for any layer but the one `writes` names. Until it is read, that
  layer has nothing to say; then subscribers hear. So a server's settings can sit beside the browser's.
- `whenRead` and `flush` wait for every layer, and `close` closes them all. `writable` is whether the `writes` layer can be written.
- **Versions.** Each layer has its own version record and is migrated by itself. A read-only one is migrated in memory only. A `values`
  layer is taken as current unless it gives a `version`. A layer newer than this build stops saving, alone.

## A layer in a file

`prefsFile(path)`, from the new `@weasel-js/prefs/node`, is a synchronous storage adapter over one JSON file:

```json
{ "$version": 2, "$locks": ["gates.max"], "gates.max": 40, "gates.unseen": { "$by": "where", "$in": { "weasel": 0.5 } } }
```

- Flat paths and plain values, so a person can edit it. A record written at the file's own version is stored without its stamp,
  which already reads back as that version.
- Each write reads the file again, changes its own keys, and renames a new file over it, under a lock file, so two processes
  don't lose each other's keys. Keys it doesn't know are kept, with their order.
- It reports changes made by others. A missing file is empty. One that doesn't parse at open is unread, and is tried again. One that
  stops parsing while open, as a half-saved edit does, leaves the last good values in force. Either way writes wait until it parses
  rather than going over it.
- **A file with no `$version` is taken as current**, since a person wrote it against today's names. One kept across schema changes
  should carry the version.
- **Opening never writes the file.** Migrated values are held in memory, and reach it with `$version` at the first write.

It has its own subpath so that no browser build meets `node:fs`, as `@weasel-js/prefs/vite` does.

## The form

```tsx
const { form } = usePrefsState(store, { layer: 'user', scope: { selector: 'where', option } });
<PrefsForm {...form} onScopeChange={setOption} onLayerChange={setLayer} />
```

`layer` left out is the one `writes` names. The form shows what that layer reads (itself and what lies behind it), and edits it alone.
The app draws its own switch between layers, as it does between scopes. In a store with one layer nothing below appears.

```
  Limit      [ 4 ]    Shipped: 2  ↺          this layer's own value; what a reset goes back to
┄ Passes     [ 10 ]   from Shipped           nothing here; a layer behind supplies it
  Price      [ 1.5 ]  Project uses 3         stored here, but a nearer layer wins; the name goes there
  Max        [ 40 ]🔒 locked by Project      disabled, showing the value in force
```

- These are the lineage spec's row states with a layer's name in them. Where both apply the note names both: "from Shipped, ui".
- **A locked row** is disabled, whichever side of the lock this layer is on, through the row's existing disabled reason. A heading's
  reset skips it.
- **A leaf this layer can't hold** is left out, as is a group left with nothing in it.
- **Conditions** read what the form shows, except for selectors, which keep their real current option (the lineage spec).
- **A lock arriving mid-edit** ends the edit without writing it, and focus goes to the form.
- The notes are part of the row's description, so nothing is told by the mark or the glyph alone.

## Changes to the lineage spec

- `PrefOrigin` gains `layer`.
- A first write copies `defaultScope`, and a stored value equal to a proposal counts as proposed, only in a store with one layer.
- Its approach C, one store per level, stays rejected for grouping options. This adds stacked records for its other use, levels
  kept in separate files.
- Its `PrefsForm` notes and read-only reasons are built to take a layer's name from the start.

Everything else there stands. The plan in `docs/superpowers/plans/2026-12-24-prefs-lineage.md` is extended rather than replaced: its
first three tasks come first unchanged but for the points above.

## Other packages

- **prefs-schema, prefs-kernel:** a leaf's `layers`, in the `pref` builders and types.
- **prefs-editor:** `layers` can be edited and survives every other edit.
- **ui:** `PrefsForm` and `PrefsDialog`. `PropertyPanel`, `PrefsBar`, and menus draw nothing of layers, but a locked leaf is
  disabled in them when they are bound to a store.
- **labkit, theme:** nothing.

## Tests

- **Differential, over random schemas, lineages, layers, locks, and stored values:** a read equals a plain reference walk; `origin` read
  back gives what `get` gives; a `set` in one layer changes no other layer's records; `reset` in a layer reads as `get` from the
  layer behind it.
- **One layer:** the existing prefs, prefs-schema, and ui Prefs suites pass unchanged, and stored records are byte for byte the same.
- **The four reproductions** in "Done when", each keeping what follows:
  - `repoStorage.ts`: a leaf naming the repository's layer and the user's; the first is replaced as the repository changes.
  - `laneStorage.ts`: its fetches stay, as a small adapter whose synchronous read answers with what it last saw, so the tab still
    shows something while the server is down. The key table, the routing, and the copying go.
  - `syncLedgerPrefs`: the same, over the ledger.
  - The gates: repositories as options in one set of records. skulkr keeps a file for each today, all on one machine, so converting
    it means moving those rows into the machine's file.
- **Layers changing:** `setLayer` with writes queued, twice in a row, and to storage that fails; a slow layer landing after an edit.
- **Files:** two processes writing different keys; a hand edit while open; a file that stops parsing and is then fixed.
- **Form:** each row state above, with and without a scope, by keyboard, and in right-to-left text.
- **Cost:** opening, one `set`, and a weighted read, with one layer and with four, before and after, on one fleet node.

## Left to the builder

File layout, internal names, how the combined scope is built and cached, the wording of warnings and notes, how the file adapter
watches, and the split into commits. Existing exports keep their signatures; new arguments are optional.
