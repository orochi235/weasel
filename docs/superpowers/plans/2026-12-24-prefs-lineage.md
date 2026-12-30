# Prefs lineage and layers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An option of a scoped pref can have a parent whose value it follows; a store can read through several ordered sources, any of which the app trusts can lock a leaf; and `PrefsForm` can edit one option of one source, showing what follows, what differs, and what is locked.

**Architecture:** Storage stays `{ $by, $in, $else }`. The one lookup, `prefScopeMember`, walks a chain of option ids instead of trying one; every reader is handed the chain. A store over several layers keeps a record cache for each, and folds what they hold into one ordinary `PrefScope` per leaf when a snapshot is built, so every reader past the snapshot is the one lineage already has. A store over one layer never enters that code. The store adds origin, overrides, scoped reset, and locks on top; `usePrefsState` turns those into `form.scope` and `form.layer`; the form draws them by rewriting the schema it draws.

**Tech Stack:** TypeScript, React, vitest, the repo's seeded property tests (`*.pbt.test.ts`).

**Specs:** `docs/superpowers/specs/2026-12-24-prefs-lineage-design.md` ("the lineage spec") for Tasks 1 to 3, and `docs/superpowers/specs/2026-12-25-prefs-layers-design.md` ("the layers spec") for 4 to 7; Tasks 8 to 10 need both. Read them before any task; they hold the reasons. Where they differ, the layers spec wins.

## Global Constraints

- A schema with no parents, and a store with one layer, read, write, store, and cost exactly what they do today. Existing prefs, prefs-kernel, prefs-schema, storage, and ui Prefs tests pass **unchanged**.
- No migration of stored values. Every existing export keeps its signature; new arguments are optional and last.
- An edit in one scope changes only that option and those following it.
- New names say **lineage** and **follows** for options, and **layer** and **behind** (farther) or **nearer** for sources; "inherit" already means auto here.
- A write never lands in a layer nobody named or chose, and a lock never deletes what another layer stored.
- Option ids come from the app: read and write them with `getOwn` / `setOwn` (`@weasel-js/registry`), never bare indexing.
- Work only in `/Users/mike/src/weasel/.worktrees/prefs-lineage`, branch `prefs-lineage`, by absolute path. Commit by path (`git commit -- <paths>`), never `git add -A`. Commit messages end with the session's attribution lines.
- Locally run one test file at a time: `npm test -- <file> --maxWorkers=1` inside its package. More than one file, any typecheck, and any `*.browser.test.*` goes to the fleet as one `onto do --kind test` job, in the foreground, with no `--node`. No local full suites, builds, or dev servers from agents.
- No inline scripts or heredocs in shell calls; write a file and run it.
- Files stay under 400 lines and functions under 120 (`npm run check:size`). `store.ts` is at 344, `PrefsForm.tsx` at 376, and `prefs-kernel/src/schema.ts` at 358, so new logic goes in new files.
- A timer with a computed delay waits through `after` (`@weasel-js/registry`), and no bare `setInterval` (`check:timers`, `check:frame-loops`).
- No competitor product names, and no browser launched by an agent.

## Review Focus

1. An admitted id that is also an `Object.prototype` name (`constructor`, `__proto__`): reads, writes, and resets as any other id. Task 1.
2. Stored ids the app no longer knows: they read, don't warn, and are left out of what the form lists. Tasks 3 and 8.
3. `parentOf` throws, or returns the id itself: the read doesn't throw; that option has no parent, with one warning. Task 1.
4. Parents, the scope, or the layer change while a row is being edited: the edit lands where it began, and a debounced write is neither lost nor moved. Task 9.
5. A layer's storage is replaced (`setLayer`) with writes still queued: they reach the storage they were made for, never the new one. Task 6.
6. A lock lands on a leaf another layer already holds a value for: that value is still stored, and is back once the lock goes. Task 5.
7. A settings file is half saved, or edited by a person, while a write waits: nobody's keys are lost. Task 7.

---

### Task 1: The chain, in prefs-kernel

**Files:**
- Create: `packages/prefs-kernel/src/lineage.ts`, `packages/prefs-kernel/src/lineage.test.ts`
- Modify: `packages/prefs-kernel/src/scope.ts`, `schema.ts` (enum), `judge.ts` (`scopedValue`), `index.ts`, `internal.ts`; and the lists of names `packages/prefs-schema/src/{index,internal}.ts` and `packages/prefs/src/index.ts` re-export (`index.test.ts` in prefs-schema holds them to the kernel's)

**Interfaces — produces:**

```ts
// lineage.ts; the first three are public
export type PrefParentOf = (option: string) => string | undefined;
export interface PrefLiveParents { parentOf: PrefParentOf; subscribe: (changed: () => void) => () => void }
export type PrefLineage = Readonly<Record<string, PrefParentOf | PrefLiveParents>>;
/** The option, then each ancestor. Empty for PREF_ELSE. */
export type PrefChainOf = (selector: string, option: string) => readonly string[];
export function prefChainOf(parentsOf: (selector: string) => PrefParentOf | undefined, warn?: (text: string) => void): PrefChainOf;
/** From an enum's `parent`s and `groups`; undefined where it declares none. */
export function prefEnumParents(leaf: PrefEnum): PrefParentOf | undefined;

// schema.ts
interface PrefEnumOption { parent?: string }                      // added field
export interface PrefEnumGroup { value: string; label: string; parent?: string }
interface PrefEnumBase { groups?: readonly PrefEnumGroup[] }      // added field

// scope.ts: chainOf is the new last argument of each
prefScopeMember(scope, option, overridesOf?, chainOf?)
prefScopeOptionValue(scope, option, absent, overridesOf?, chainOf?)
prefScopeValue(stored, selection, absent, overridesOf?, chainOf?)
weighScope(stored, weights, absent, overridesOf?, optionsOf?, chainOf?)
writeDeclared(stored, selectors, under, now, next, absent, overridesOf?, held?, chainOf?)
/** The option whose slot supplied the member, or PREF_ELSE; `value` may be PREF_NO_MEMBER. */
export function prefScopeSupplier(scope, option, overridesOf?, chainOf?): { option: string; proposed: boolean; value: unknown };
```

`prefScopeMember` becomes `prefScopeSupplier(...).value`. The walk: for each id of the chain, skip it if a closed list leaves it out; take its stored value, else its proposed one; after the chain, the shared value. With no `chainOf`, the chain is `[option]`, allocated nowhere on the weighted path. `PREF_ELSE` as an option reads and writes the shared value.

- [ ] **Step 1: Write failing tests** in `lineage.test.ts`, over `scope = { $by: 'where', $in: { ui: 2, 'ui.Slider': 4 }, $else: 3 }` and a parent by the last dot:
  - `reads the nearest value up the chain`: `ui.Slider` 4, `ui.Badge` 2, `ui.Badge.dot` 2, `core` 3, `PREF_ELSE` 3.
  - `a nearer proposed value beats a farther stored one`: overrides `{ ui: 0, 'ui.Slider': 9 }`, `$in: { ui: 2 }` reads `ui.Slider` as 9.
  - `skips an id a closed list leaves out`: overrides `['ui']` with `$in: { ui: 2, 'ui.Slider': 4 }` reads `ui.Slider` as 2.
  - `writes an unlisted option to its nearest listed ancestor`: same overrides, `writeDeclared` at `ui.Slider` with 7 gives `$in.ui` 7.
  - `a cycle stops at the first repeat and warns once`: `a→b→a` gives `['a', 'b']`; two reads, one warning.
  - `a parentOf that throws gives no parent and warns once`; `an id that is its own parent has none`.
  - `constructor and __proto__ are ordinary ids`: write then read each; `core` still reads 3.
  - `weighs each option through its own chain`: weights `{ where: { 'ui.Badge': 1, core: 1 } }` give values 2 and 3.
  - `an enum's options and groups name parents`: options `dim` and `dark` with parent `darks`, group `{ value: 'darks', label: 'Dark' }`; `prefEnumParents(leaf)('dim')` is `'darks'`.
  - `a condition reads a stored scope through an enum's groups` (through `prefJudge`).
- [ ] **Step 2:** `npm test -- src/lineage.test.ts --maxWorkers=1` in `packages/prefs-kernel`. Expected: FAIL, `./lineage` not found.
- [ ] **Step 3: Implement** as above. In `judge.ts`, build the chain from the schema's enum leaves only; conditions read values already folded for admitted selectors.
- [ ] **Step 4:** Run `lineage.test.ts`, then `scope.test.ts`, then `scopeSpec.test.ts`, one at a time. Expected: PASS, the last two unedited.
- [ ] **Step 5: Commit** `prefs-kernel: a scope reads up a chain of options`.

### Task 2: The store reads and writes through lineage

**Files:**
- Create: `packages/prefs/src/lineageSource.ts`, `packages/prefs/src/store.lineage.test.ts`
- Modify: `packages/prefs/src/{store,snapshot,storeWrites,open,splitCheck,css,index}.ts`
- Test: also `packages/prefs/src/css.lineage.test.ts`

**Interfaces**
- Consumes: Task 1.
- Produces:

```ts
interface PrefsOptions { lineage?: PrefLineage }                       // so usePrefsStore has it too
createPrefsStore(schema, cache, validators?, onClose?, version?, blends?, lineage?)
// lineageSource.ts
export function lineageSource(leaves: ReadonlyMap<string, PrefLeaf>, admitted: ReadonlySet<string>, lineage?: PrefLineage):
  { chainOf: PrefChainOf | undefined; subscribe(changed: () => void): () => void };
interface SnapshotSource { chainOf?: PrefChainOf; groups?: ReadonlyMap<string, readonly string[]> }
interface PrefsCssSource { chainOf?: PrefChainOf }                     // a store carries its own
```

`selectors` keeps meaning the options that can be chosen; `groups` is separate, so a group is storable (`repairScope` keeps it, `at` accepts it) but is never a current option and gets no CSS block. `PREF_ELSE` is accepted in `at` for any selector and stays in the selection as itself; a selector leaf read under `PREF_ELSE` or a group reads its current option. `values({ at })` is cached per snapshot and selection.

- [ ] **Step 1: Write failing tests** in `store.lineage.test.ts` (schema: number `max`, default 40, scopes `where`; `where` admitted; parent by last `/`):
  - `follows weasel, then all`: set 20 at `weasel`; `weasel/ui/Slider` reads 20, `onto` reads 40; set 50 at `PREF_ELSE`; `onto` reads 50.
  - `stores the flat shape`: `store.scope('max')` equals `{ $by: 'where', $in: { weasel: 20 }, $else: 50 }`.
  - `an enum group holds a value and is never chosen`: set at a group; its option reads it; the enum leaf refuses the group as its own value; after reopening from storage the value is still there.
  - `$else names an enum's shared value`: with `look.mode` at `dark`, `set('gap', 6, { at: { 'look.mode': PREF_ELSE } })` leaves dark's own value alone.
  - `the selector reads its current option at a group or $else`: `values({ at })` has `look.mode` `'dark'`.
  - `values at a scope is one object until something changes`: `toBe` twice; not after a write.
  - `live parents tell subscribers`: moving an id's parent calls the listener once, with `[]` when no current value changed and with the leaf when one did; after `close`, `subscribe`'s cleanup has run.
  - `warns once each`: unknown parent, group named as an option, option named `$else`, a `lineage` entry for an enum or for a selector not admitted.
- [ ] **Step 2: Write failing test** `css.lineage.test.ts`: `each option's block says what get reads there, and a group has no block`.
- [ ] **Step 3:** Run each. Expected: FAIL.
- [ ] **Step 4: Implement.** `checkPrefScopes` gains codes `'parent' | 'group' | 'reserved'` for the enum problems; the `lineage` warnings live in `lineageSource`. Pass `chainOf` at every call listed by `grep -rn 'prefScopeMember\|weighScope\|prefScopeValue\|writeDeclared' packages/*/src`.
- [ ] **Step 5:** Both files pass; then the whole of `packages/prefs`, `packages/prefs-kernel`, and `packages/prefs-schema` as one fleet job, with no existing test edited. Expected: PASS.
- [ ] **Step 6: Commit** `prefs: a store reads scoped values through their parents`.

### Task 3: Origin, overrides, scoped reset, cascade

**Files:**
- Create: `packages/prefs/src/scopeQueries.ts`, `packages/prefs/src/scopeReset.ts`, `packages/prefs/src/store.origin.test.ts`, `packages/prefs/src/store.lineage.pbt.test.ts`
- Modify: `packages/prefs/src/{store,storeWrites,index}.ts`

**Interfaces — produces, on `PrefsStore`:**

```ts
/** `layer` is absent until Task 4, and where the schema answered. */
export interface PrefOrigin { from: 'value' | 'proposed' | 'default' | 'auto'; at: PrefSelection; layer?: string }
set(path, value, write?: { at?: PrefSelection; cascade?: boolean }): void;
reset(path?: string, write?: { at?: PrefSelection; cascade?: boolean }): void;
isAtReset(path?: string, read?: { at?: PrefSelection }): boolean;
origin(path, read?: { at?: PrefSelection }): PrefOrigin;
overrides(path, selector: string, read?: { at?: PrefSelection }): readonly string[];
/** What the leaf would read there after `reset`, and from where. */
resetReading(path, read?: { at?: PrefSelection }): { value: unknown; origin: PrefOrigin };
```

`resetReading` isn't in the spec: the form needs it for "ui: 2" and "Reset to 2". A stored value deep-equal to what `defaultScope` gives the same slot counts as `proposed`. `cascade` is a scoped reset of every override below, in one `cache` change.

- [ ] **Step 1: Write failing tests** in `store.origin.test.ts` (20 at `weasel`, 8 at `weasel/ui`):
  - `names who supplied it`: at `weasel/ui/Slider`, `{ from: 'value', at: { where: 'weasel/ui' } }`; at `onto`, `{ from: 'default', at: { where: PREF_ELSE } }`.
  - `answers for each of two selectors`: scopes `[look.mode closed ['types'], where]`; `at` holds both keys.
  - `overrides lists those below`: at `weasel` `['weasel/ui']`; at `PREF_ELSE` `['weasel', 'weasel/ui']`; at `weasel/ui` `[]`; an id the app dropped is still listed.
  - `reset follows the parent again`: `weasel/ui` reads 20, `isAtReset` true there, `weasel` still 20.
  - `reset at $else leaves every option's own value`.
  - `reset of the last value deletes the record` (`isSet` false), `never pins a clearable pref empty`, and `leaves a pref that starts auto pinned`.
  - `reset returns to what defaultScope gives the option`, with origin `proposed`.
  - `reset at an option a closed list leaves out changes nothing`.
  - `a group reset skips prefs at does not reach`: a pref with no `scopes` in the same group keeps its value.
  - `cascade clears below in one change`: `set('max', 12, { at: weasel, cascade: true })`; `weasel/ui` reads 12; the listener ran once.
  - `reset() with no at is as before`.
- [ ] **Step 2: Write the failing property test** `store.lineage.pbt.test.ts`, following `packages/prefs/src/store.scope.pbt.test.ts`. Random schemas of one or two selectors (open, closed, proposed, `defaultScope`), random forests of up to 12 ids and 4 levels, random writes. A reference walk of about 20 lines lives in the test. Properties: `get` equals the reference; `get` at `origin.at` equals `get`; `set` then `get` at one `at` agree; `resetReading` equals `get` after `reset`; after `cascade`, each option below reads the written value unless proposed; a write at an option changes no option whose origin was not that slot.
- [ ] **Step 3:** Run each. Expected: FAIL, `origin is not a function`.
- [ ] **Step 4: Implement.** Queries in `scopeQueries.ts`, clearing in `scopeReset.ts`; `store.ts` only wires them.
- [ ] **Step 5:** Both files pass; then `WEASEL_PBT=1` on the property file and all of `packages/prefs`, as one fleet job. Expected: PASS.
- [ ] **Step 6: Commit** `prefs: ask where a scoped value comes from, and put one option back`.

### Task 4: A store reads through layers

**Files:**
- Create: `packages/prefs/src/layers.ts` (the types, order, who may hold what), `packages/prefs/src/foldLayers.ts` (several stored values into one), `packages/prefs/src/layerQueries.ts`, `packages/prefs/src/foldLayers.test.ts`, `packages/prefs/src/store.layers.test.ts`
- Modify: `packages/prefs-kernel/src/schema.ts` (`PrefBase.layers`), the `pref` builders' rest types if they list fields by name, `packages/prefs/src/{store,snapshot,scopeQueries,index}.ts`

**Interfaces — produces:**

```ts
// schema.ts, on PrefBase: names of the layers that may hold it; the first writable one takes a plain write
layers?: readonly string[];

// layers.ts
export interface PrefCacheLayer { name: string; label?: string; cache: OwnedRecordCache; readOnly?: boolean; canLock?: boolean }
/** What `createPrefsStore` takes in place of a cache. Nearest first. */
export interface PrefCacheLayers { layers: readonly PrefCacheLayer[]; writes?: string }
createPrefsStore(schema, cache: OwnedRecordCache | PrefCacheLayers, ...)
export const LOCKS_RECORD = '$locks';
export interface PrefLayerInfo { name: string; label: string; writable: boolean; locks: readonly string[] }

// foldLayers.ts. `held` nearest first, each a layer's repaired value or FOLD_NOTHING; `schema` what an unset leaf holds.
export const FOLD_NOTHING: unique symbol;
export function foldLayers(held: readonly unknown[], schema: unknown, overridesOf: PrefOverridesLookup, chainOf: PrefChainOf | undefined): unknown;

// on PrefsStore; `layer` reads as if the nearer layers weren't there
get(path, read?: { weights?; at?; layer?: string })
values(read?: { at?; layer?: string })
origin(path, read?: { at?; layer?: string })
overrides(path, selector, read?: { at?; layer?: string })
scope(path, read?: { layer?: string })
scopes(read?: { layer?: string })
auto(read?: { layer?: string })
holding(path, read?: { at?: PrefSelection }): readonly string[];
layers(): readonly PrefLayerInfo[];
```

**The fold.** Read "Reading" in the layers spec first. The result is one value that, read by Task 1's walk, answers what asking each layer in turn would:

- A value not split by the outermost selector `s` met is taken to answer for every option of `s`: it is used under each one, with any scope by `s` inside it already resolved at that option, so no selector is met twice on the way down.
- For each option any layer or the schema's scope names in `$in`, and each a closed list proposes for, the folded `$in` holds the fold of what each layer's own walk supplies there, a layer whose walk reaches a proposing option without a value (in a closed list, or in the schema's `defaultScope` at this level) supplying nothing. An option nobody names needs no entry: its walk meets the same nearest named ancestor in every layer.
- `$else` is the fold of the layers' shared values. An entry nobody supplies is left out, so the closed list's proposal still answers.
- The first layer that answers in full (a plain value) ends the list.

**Which layers.** A leaf's layers are those its `layers` allows, starting from the farthest that locks it (a `canLock` layer whose `$locks` names the leaf or a group over it, and that may hold it), and from the one `layer` names where that is farther. The nearest with an auto mark or a value decides auto for the whole leaf; an auto mark farther back is skipped. A pinned-empty record answers with nothing. A stored value that doesn't fit the schema at all is not there; one `repairPrefValue` changes still answers. Tell the two apart by a check on the kind's own validator, in `layers.ts`, and never for a store with one layer.

**One layer.** `SnapshotSource.cache` and everything under it stay as they are; `store.ts` picks the layered source only for two or more. A view from a farther layer is a snapshot part built when first asked, cached on the snapshot by layer, so `values({ layer })` is one object until something changes. Selection is always read through all the layers.

- [ ] **Step 1: Write failing tests** in `foldLayers.test.ts`, each checked by reading every option through `prefScopeValue`:
  - `a nearer shared value hides a farther option's`: `[{ $in: {}, $else: 1 }, { $in: { ui: 2 } }]` reads `ui` as 1.
  - `a nearer option leaves the others to the layers behind`: `[{ $in: { ui: 1 } }, { $in: { core: 2 }, $else: 3 }]` reads 1, 2, 3.
  - `a descendant named behind reads the nearer ancestor`: `[{ $in: { ui: 1 } }, { $in: { 'ui.Slider': 2 } }]` reads `ui.Slider` as 1.
  - `a plain value answers for proposed options too`.
  - `a proposal stops a nearer layer's walk, and answers only when no layer does`, for a closed list and for a `defaultScope`.
  - `nested selectors fold at every level`, `a layer split by the other selector reads the same after the fold`, and `one split by the same selector inside another`.
- [ ] **Step 2: Write failing tests** in `store.layers.test.ts` (caches from `createRecordCache` over memory adapters; layers `flags` fixed, `project`, `user`, `shipped` fixed):
  - `the nearest layer with a value answers, then the schema`; `get`, `values`, and `origin().layer` agree at each step.
  - `a layer option reads as if nearer layers weren't there`, and `values({ layer })` is `toBe` itself until a write.
  - `a leaf's layers leave the others out`: a value stored in one it doesn't name is neither read nor in `holding`.
  - `a leaf naming no layer the store has warns once and reads its default`.
  - `auto`: near mark over far value; near value for one option over far mark; `isAuto` and `origin` in each.
  - `an object or a list is the nearest layer's whole`.
  - `a misfit is passed over and a repairable value is not`: `'x'` for a number falls through; 99 with max 40 answers 40. In a store with one layer `'x'` reads the default, as today.
  - `a stored value equal to the proposed one has origin value`, and `proposed` with one layer.
  - `a selector's current option comes through all the layers and is used by a view from any`.
  - `weights resolve each option through the layers`.
  - `a lock starts the read at its layer`, `a lock by a layer without canLock is ignored with a warning`, `the farther of two locks holds`, `a group's lock reaches its leaves and not one its layer may not hold`.
  - `names must be unique` and `$locks is in neither stored() nor entries told to subscribers`.
- [ ] **Step 3:** Run each. Expected: FAIL. Implement. Run each, then all of `packages/prefs` and `packages/prefs-kernel` as one fleet job. Expected: PASS, no existing test edited.
- [ ] **Step 4: Commit** `prefs: a store reads through several layers`.

### Task 5: Writes to a layer, and locks

**Files:**
- Create: `packages/prefs/src/layerWrites.ts`, `packages/prefs/src/store.layerWrites.test.ts`, `packages/prefs/src/store.layers.pbt.test.ts`
- Modify: `packages/prefs/src/{store,storeWrites,scopeReset,layers,index}.ts`

**Interfaces — produces, on `PrefsStore`:**

```ts
set(path, value, write?: { at?; cascade?; layer?: string }): void;
reset(path?, write?: { at?; cascade?; layer?: string }): void;
setAuto(path, next, write?: { layer?: string }): void;
isAtReset(path?, read?: { at?; layer?: string }): boolean;
isSet(path, read?: { layer?: string }): boolean;
isAuto(path, read?: { layer?: string }): boolean;
resetReading(path, read?: { at?; layer?: string }): { value: unknown; origin: PrefOrigin };
lock(paths: string | readonly string[], write: { layer: string }): void;
unlock(paths: string | readonly string[], write: { layer: string }): void;
blocked(path, read?: { layer?: string }): PrefBlock | undefined;

export type PrefBlock =
  | { why: 'locked'; by: string } | { why: 'layer' } | { why: 'readOnly' } | { why: 'empty' };
```

With no `layer`, a write goes to the first writable layer the leaf's `layers` lists, else to the one `writes` names. `reset()` over a group resets each leaf in the layer a plain write to it would go to, and skips blocked ones without warning. `readOnly` means by nature (fixed values, or opened so): a layer whose storage isn't read yet, or is newer, takes session writes as today.

- [ ] **Step 1: Write failing tests** in `store.layerWrites.test.ts`:
  - `a plain set goes to writes`; `to the first writable of the leaf's layers`; `to the one named`; in each, every other layer's `cache.entries()` is unchanged.
  - `a write stores only the option it lands on`: with a `defaultScope` of two options, the record holds one; with one layer it holds both, as today.
  - `a hidden write is stored and warns once per path`; naming the layer doesn't warn; subscribers hear an empty list.
  - `reset reads what lies behind`, plain, at an option, and with `cascade`; `resetReading` says it beforehand.
  - `setAuto writes a mark even where the leaf starts auto`, so a value behind doesn't show; `setAuto(false)` pins what it read.
  - `clearing pins empty in that layer only`.
  - `each block refuses, warns once, and changes nothing`, and `blocked` names it: locked from in front, locked from behind, not in the leaf's `layers`, fixed values.
  - `a locked value is stored through the lock and read again after`: `user` 5, project locks at 9, `get` 9, `unlock`, `get` 5.
  - `the locking layer can still write`; `a lock with no value reads what lies behind`; `lock on a layer without canLock warns and does nothing`.
  - `lock and unlock tell subscribers`: leaves whose value changed, else an empty list; `layers()` shows the paths.
  - `one batch over two layers tells once`.
- [ ] **Step 2: Write the failing property test** `store.layers.pbt.test.ts`: Task 3's random schemas and lineages, 1 to 4 layers with random `layers`, locks, fixed values, and stored values, and random writes. A reference that asks each layer in turn, written plainly in the test with no use of `foldLayers`. Properties: `get` and `get({ layer })` equal the reference at every option and under random weights; `origin` read back at `{ at, layer }` gives what `get` gives; a `set` changes no other layer's records; `get` after `reset({ layer })` equals the reference with that value gone; with one layer, the records are byte for byte what `createPrefsStore` over a bare cache stores.
- [ ] **Step 3:** Run each. Expected: FAIL. Implement: `layerWrites.ts` picks the layer and the refusal; `prefWrites` is made once per layer, given a base of that layer's own record alone where there are several.
- [ ] **Step 4:** Both pass; then `WEASEL_PBT=1` on the property file and all of `packages/prefs`, as one fleet job.
- [ ] **Step 5: Commit** `prefs: write, reset, and lock one layer`.

### Task 6: Opening layers, migrating them, and changing them

**Files:**
- Create: `packages/prefs/src/openLayers.ts`, `packages/prefs/src/openLayers.test.ts`, `packages/prefs/src/setLayer.test.ts`, `packages/prefs/src/migrate.locks.test.ts`
- Modify: `packages/prefs/src/{open,migrate,store,usePrefsStore,index}.ts`

**Interfaces — produces:**

```ts
export type PrefLayer = { name: string; label?: string; canLock?: boolean } & PrefLayerSource;
export type PrefLayerSource =
  | { storage: StorageAdapter; prefix?: string; readOnly?: boolean }
  | { values: Readonly<Record<string, unknown>>; locks?: readonly string[]; version?: number };
/** `storage` and `prefix` as now, or `layers`; not both. */
export type PrefsOptions = PrefsCommonOptions & ({ storage: StorageAdapter; prefix: string } | { layers: readonly PrefLayer[]; writes?: string });
export type PrefsMigration = (records: Map<string, unknown>, auto?: Set<string>, empty?: Set<string>, locks?: Set<string>) => void;
store.setLayer(name: string, source: PrefLayerSource | undefined): void;
// PrefCacheLayers gains: open?: (name: string, source: PrefLayerSource) => { cache: OwnedRecordCache; stop: () => void }
```

Keep `PrefsOptions` assignable from what callers pass today: `interface X extends PrefsOptions` in the tree must still compile, so if a union breaks one, keep the interface with optional fields and check at open. `migrate.ts` splits into a pure `migrated(entries, storedVersion, migrations)` that returns the changes, and its two uses: writing them (as now), and `seed`ing them, which holds them in memory for a read-only layer. `values` are raw values at `version ?? migrations.length`, held in a cache opened `writable: false` and migrated in memory.

- [ ] **Step 1: Write failing tests** in `openLayers.test.ts`:
  - `storage and prefix alone are one layer named user`; `both forms throw`; `two writable layers with no writes throw, naming them`; `writes naming no layer, or a fixed one, throws`; `duplicate names throw`. A throw leaves every adapter it opened released.
  - `each layer migrates from its own version`; `a read-only one migrates in memory and its storage is untouched`; `a newer one stops saving alone`.
  - `a migration that renames a leaf renames its lock` (`migrate.locks.test.ts`), and `$locks is never in records`.
  - `openPrefsSync takes an adapter that can't be read at once, but not for writes`: it says nothing until read, then subscribers hear the leaves that changed; a write made to it before that lands is saved.
  - `whenRead and flush wait for every layer; close closes each; writable is writes' own`.
  - `openPrefs awaits them all`.
  - `usePrefsStore shares one store between components passing the same layers array`, and closes it after the last unmounts.
- [ ] **Step 2: Write failing tests** in `setLayer.test.ts`:
  - `subscribers hear once, of each leaf whose value changed`; `canLock, label, and place stay`; `a new layer's locks apply`.
  - `undefined empties it`: reads fall through, `blocked` is `empty`, a leaf listing it first writes to the next.
  - `writes queued for the old storage still reach it, and none reach the new`, once and twice in a row.
  - `a new storage that fails to read says nothing until it can`; `a source that can't be opened leaves the old one in place and throws`.
  - `after close, and on a store made without open, it warns and does nothing`.
- [ ] **Step 3:** Run each. Expected: FAIL. Implement. Then all of `packages/prefs` as one fleet job. Expected: PASS, `migrate.test.ts` and `open.test.ts` unedited.
- [ ] **Step 4: Commit** `prefs: open a store over layers, and replace one while it is open`.

### Task 7: A layer in a file, and the four reproductions

**Files:**
- Create: `packages/prefs/src/node.ts`, `packages/prefs/src/prefsFile.ts`, `packages/prefs/src/prefsFile.test.ts`, `packages/prefs/src/prefsFile.processes.test.ts` with its child script beside it
- Modify: `packages/prefs/package.json` (`./node` export), `packages/prefs/tsup.config.ts`, `packages/prefs/src/openLayers.ts`, and wherever `./vite`'s subpath is listed for aliases and docs (`grep -rn "prefs/vite"`)

**Interfaces — produces:**

```ts
// @weasel-js/prefs/node
export interface PrefsFileAdapter extends SyncStorageAdapter { readonly handEdited: true; close(): void }
export function prefsFile(path: string, options?: { watch?: boolean }): PrefsFileAdapter;
```

`handEdited` tells `openLayers` two things: no `$version` means the current one, and migrated records are `seed`ed at open and written, with `$version`, only with the first write. Records whose stamp is the file's version are stored bare; others keep their stamp. The adapter takes a layer's `prefix`, default `''`. Each write takes a lock file (`<path>.lock`, opened `wx`, holding the pid; one left by a dead process is taken over), reads the file again, changes its own keys, and renames a new file over it.

- [ ] **Step 1: Write failing tests** in `prefsFile.test.ts`, in a temporary directory:
  - `reads flat paths and plain values`, the layers spec's example file, `$locks` included.
  - `writes plain values, keeping the order and the keys it doesn't know`, with a trailing newline; a deleted key goes.
  - `no $version is current`: with two migrations, an unversioned file's values are not migrated; `$version: 0`'s are.
  - `opening never writes`: the bytes and the mtime are the same after open and `close`, with migrations pending; the first `set` writes the migrated records and `$version`.
  - `a missing file is empty and is made by the first write`, its directory too.
  - `a file that doesn't parse at open is unread`: the layer says nothing, writes wait, and fixing the file lets both through.
  - `one that stops parsing while open keeps the last good values`, and a write waits until it parses, then keeps the person's edit to another key.
  - `a hand edit while open reaches subscribers`; the adapter's own write doesn't come back as a remote one.
  - `a lock file left by a dead process is taken over; a live one's is waited for`.
  - `an infinity round-trips`.
- [ ] **Step 2: Write the failing test** `prefsFile.processes.test.ts`: two child processes each set 50 keys of their own in one file; all 100 are there after.
- [ ] **Step 3:** Run each. Expected: FAIL. Implement. Run each: PASS. `npm run check:unnameable -- --build packages/prefs` on the fleet passes, and `grep -c "node:fs" packages/prefs/dist/index.js` there is 0.
- [ ] **Step 4: Commit** `prefs: keep a layer in a JSON file a person can edit`.
- [ ] **Step 5: The four reproductions**, `packages/prefs/src/layers.reproductions.test.ts`, each with no layering code of its own beyond the store's options, keeping what the layers spec's "Tests" says each must: `per-repository keys` (a leaf with `layers: ['repo', 'user']`, `setLayer('repo', …)` as the repository changes); `prefs kept on a server` (an adapter whose synchronous read answers with what it last saw, and leaves naming that layer); `two prefs shared with a ledger` (the same, over a second adapter that reports remote changes); `gates` (flags over the machine's file, repositories as options by lineage). A reproduction that needs a workaround means the store is wrong: report it, don't write the workaround. Commit `prefs: the hand-rolled layers it replaces, as tests`.

### Task 8: The form binding

**Files:**
- Create: `packages/prefs/src/formScope.ts`, `packages/prefs/src/formLayer.ts`, `packages/prefs/src/formLayer.test.tsx`, `packages/prefs/src/formScope.test.tsx`
- Modify: `packages/prefs/src/hooks.ts`, `react.ts`, `index.ts`

**Interfaces**
- Consumes: the store methods of Tasks 3 to 5.
- Produces:

```ts
export interface PrefsScopeOptions { selector: string; option?: string; label?: (id: string) => string | undefined; sharedLabel?: string }
export type PrefScopeHeld =
  | { why: 'unlisted'; option: string }                    // whose value it reads; PREF_ELSE for shared
  | { why: 'auto' }
  | { why: 'selector'; selector: string; option: string }; // names, as shown
export interface PrefScopeRow {
  own: boolean;                 // has its own value here, stored or proposed
  from: string;                 // option supplying it, or PREF_ELSE
  afterReset?: { value: unknown; from: string; proposed: boolean };  // only where a reset would change something
  differ: readonly string[];
  held?: PrefScopeHeld;         // read-only here, and why
}
export interface PrefsFormScope { selector: string; option: string | undefined; rows: ReadonlyMap<string, PrefScopeRow>; label: (id: string) => string | undefined }
interface PrefsFormBinding { scope?: PrefsFormScope }
usePrefsState(store, options?: { scope?: PrefsScopeOptions; layer?: string })

export interface PrefLayerRow {
  own: boolean;                     // this layer holds a value here (at the scope's option, with a scope)
  from?: string;                    // label of the layer behind that supplies it; absent where the schema does, or `own`
  afterReset?: { value: unknown; from?: string };             // only where a reset would change something
  over?: { layer: string; label: string; value: unknown };    // a nearer layer wins: its name, and what is in force
  held?: PrefBlock & { label?: string };                      // `blocked` for this layer; `label` names a locking layer
}
export interface PrefsFormLayer { name: string; label: string; rows: ReadonlyMap<string, PrefLayerRow> }
interface PrefsFormBinding { layer?: PrefsFormLayer }          // absent for a store with one layer
```

`layer` left out is the one `writes` names. With one, `values`, `onChange`, `onReset`, `isAtReset`, `onAutoChange`, `auto`, and `scopes` are that layer's: what it reads (itself and what lies behind it), and writes to it alone. Each scope row's `from`, `afterReset`, and `differ` are read in the layer too. A leaf blocked by `why: 'layer'` has a row, which Task 9 leaves out. For a locked leaf `values` holds the value in force.

`rows` has an entry for each leaf split by the selector and no other. `label(PREF_ELSE)` is `sharedLabel`, default `'All'`. `label` left out gives an enum's option or group label, else the id. Every write and reset uses `at = { [selector]: option ?? PREF_ELSE, [each outer selector]: PREF_ELSE }`. A row is held by a selector when `origin` read under the current options names an outer option other than `PREF_ELSE`.

- [ ] **Step 1: Write failing tests:**
  - `values, onChange, onReset, and isAtReset are the scope's`.
  - `the selector's own leaf keeps its current option in values`.
  - `rows says own, from, afterReset, and differ` at `weasel`, `weasel/ui`, and All, on Task 3's data.
  - `held` for each of the three reasons; `an outer selector holding nothing does not hold the row, and an edit lands at the option` (scopes `[look.mode open, where]`, mode `dark`: after `onChange` at `ui`, `$in.dark` is absent and `get` at `ui` under mode `light` reads the new value).
  - `an auto row is held below All and not at All`.
  - `a label of undefined drops the id from differ`.
  - `form is stable`: rerendering with an equal scope gives the same `form`; a write to another store's prefs doesn't change it.
  - `no scope option and one layer give today's binding`, with neither key.
  - `a layer's binding reads and writes that layer alone`: layers `project` over `user` over `shipped`, form on `user`: `values` shows the user's value where the project's wins, `onChange` leaves the project's record alone, `onReset` goes back to shipped's.
  - `layer rows say own, from, afterReset, and over`, one leaf each, with labels; `over` is absent where the nearer layer's value is the same one this layer reads.
  - `held names the lock`, for a lock in front of and behind the form's layer, and `readOnly` for a form on a fixed layer.
  - `scope and layer together`: at `ui` on `user`, a value shipped supplies through All reads `from` `'All'` in the scope row and `'Shipped'` in the layer row.
  - `form is stable across a write to a layer it does not show and that changes nothing it reads`.
- [ ] **Step 2:** Run each test file alone. Expected: FAIL.
- [ ] **Step 3: Implement.** `formScope.ts` holds a pure `prefScopeRows(store, options)`, `formLayer.ts` a pure `prefLayerRows(store, layer, scope?)`; the hook memoizes it on the store's snapshot objects and the scope's fields, not on the options object.
- [ ] **Step 4:** Run it, then the existing hooks tests. Expected: PASS.
- [ ] **Step 5: Commit** `prefs: usePrefsState binds a form to one scope of one layer`.

### Task 9: The form draws a scope and a layer

**Files:**
- Create: `packages/ui/src/components/Prefs/scopeSchema.ts`, `RowNote.tsx`, `RowNote.module.css`, `Prefs.scope.stories.tsx`, `Prefs.layers.stories.tsx`, `PrefsForm.scope.test.tsx`, `PrefsForm.layer.test.tsx`, `PrefsForm.scope.browser.test.tsx`
- Modify: `PrefsForm.tsx`, `PrefsRow.tsx`, `splitRows.ts`, `PrefsDialog.tsx` in the same folder

**Interfaces**
- Consumes: `PrefsFormScope`, `PrefScopeRow`, `PrefsFormLayer`, `PrefLayerRow` from Task 8.
- Produces: `PrefsFormProps { scope?: PrefsFormScope; onScopeChange?: (option: string | undefined) => void; layer?: PrefsFormLayer; onLayerChange?: (name: string) => void }`, and

```ts
/** `schema` as a scope draws it. Below the shared value: leaves with no row dropped, with groups left holding no split pref.
 *  Anywhere: held leaves marked `readout`. The same object when nothing changes. */
export function scopeSchema<T extends PrefGroup | PrefSection>(schema: T, scope: PrefsFormScope | undefined, layer: PrefsFormLayer | undefined, over?: PrefGroup | PrefSection): T;
```

Marking a held leaf `readout` is what makes a heading's reset skip it (`sourceResetPlan` leaves readouts alone). Text leaves stay in a group that survives; actions go. An alias is judged by its target. `over` is rewritten too.

A layer drops the leaves it can't hold (`why: 'layer'`), and groups left with nothing. A leaf it can't write for any other reason is drawn disabled with a `disabledReason`, not as a readout, since its value may still be a control's; `sourceResetPlan` leaves disabled leaves alone already.

**Copy for a layer, exact:** own: `{layer label}: {value}` for what is behind, or none where only the schema is. From behind: `from {label}`. Both a layer and a scope supply it: `from {layer label}, {option label}`. A nearer layer wins: `{label} uses {value}`, its label a button that calls `onLayerChange` with that layer's name. Locked: `locked by {label}` as the reason, with the kit's lock glyph. Read-only: `{layer label} can't be changed here`. Empty: `{layer label} isn't open`.

**Copy for a scope, exact:** follows: `from {label}`. Own: `{label}: {value}`, reset named `Follow {label} again`; where the schema gives a value, reset named `Reset to {value}`. Held: `from {label}`, `auto, from {sharedLabel}`, `from {selector name}: {option label}`. Differ: up to three names, then `and {n} more`, then `differs` for one or `differ` for several. A value is shown as the kit's auto readout shows it; a kind with no such text shows the label alone.

- [ ] **Step 1: Write failing tests** in `PrefsForm.scope.test.tsx`:
  - each line of copy above, in the row it belongs to, and present in the control's accessible description.
  - `an edit on a following row writes at the scope`; `the reset follows again`; `at All the reset keeps every option's own value`.
  - `prefs that don't vary are drawn only at All`, and a group left empty goes with them.
  - `a held row can't be edited`, for each reason, and `a heading's reset skips held rows`.
  - `a differing name is a button that calls onScopeChange`, by click and by Enter; four or more open a menu of the rest; an unlisted row's label is a button too, and `PREF_ELSE` calls it with `undefined`.
  - `an alias row shows its target's scope`; `split rows leave out the form's selector`; `showIf judges the scope's values, and the selector's current option`.
  - `changing the scope mid-edit`: type in a debounced text field at `ui`, switch to `core` before it settles, type there; both values land where they were typed. The same with the parent of `ui` changed instead of the scope.
  - `focus stays on the row's control across a scope change, and goes to the form when the row leaves`.
  - `disabled and readOnly forms offer no reset, and the differing names still navigate`.
- [ ] **Step 1b: Write failing tests** in `PrefsForm.layer.test.tsx`:
  - each line of the layer copy, in its row and in the control's accessible description, with and without a scope.
  - `a locked row is disabled, shows the value in force, and a heading's reset skips it`, for a lock on either side of the form's layer.
  - `a lock arriving mid-edit ends the edit`: type in a debounced text field, lock the leaf before it settles; nothing is written and focus is on the form.
  - `changing the layer mid-edit`: the text lands in the layer it was typed in.
  - `leaves a layer can't hold are left out`, and a group left empty.
  - `the winning layer's name goes there`, by click and by Enter.
  - `with neither scope nor layer the markup is what it was`: the existing suites, unedited.
- [ ] **Step 2: Write failing browser test** `PrefsForm.scope.browser.test.tsx`: `a following row is dashed and an own row is not`; `the note sits at the row's inline end in rtl`; `a long note truncates before the control shrinks`.
- [ ] **Step 3:** Run the first locally and the second on the fleet by its file. Expected: FAIL.
- [ ] **Step 4: Implement.** `RowNote` is the row's hint, for a scope, a layer, or both. Read `docs/traps/css-theme.md` before the stylesheet and `docs/traps/testing.md` before the browser test.
- [ ] **Step 5: Write the story** `Prefs.scope.stories.tsx`, `StopGates`: skulkr's gates (Unseen, Next new, Price, Most passes) for All, two repositories, and areas under one, with the app's own switch. It contains no code about following, origins, or differing; that is the spec's closing condition.
- [ ] **Step 5b: Write the story** `Prefs.layers.stories.tsx`, `ProjectAndUser`: one schema over `project` (may lock), `user`, and `shipped`, with the app's own switch between the first two, a locked row, a hidden user value, and a row only the user's layer may hold. No layering code in it.
- [ ] **Step 5c: Bound controls.** A locked leaf is disabled in a control bound by `packages/prefs/src/prefBindings.ts`'s hooks: they return `isDisabled` from `store.blocked`, only for a store with more than one layer. Test in `packages/ui/src/components/prefBindings.test.tsx`'s style, in a new file.
- [ ] **Step 6:** New tests pass; every existing file in `components/Prefs` passes unedited, as one fleet job.
- [ ] **Step 7: Commit** `ui: PrefsForm edits one scope of one layer and shows where values come from`.
- [ ] **Step 8 (controller): Show Mike both stories**, light and dark. The dashed row, the notes, and the lock are a proposed look; the branch doesn't merge until Mike has seen it.

### Task 10: The schema editor, docs, and landing

**Files:**
- Modify: `packages/prefs/src/edit/kindSchemas.ts`, `kindAttrTable.ts`, and `packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx` as the option fields need; `packages/prefs/README.md` ("Scoped prefs"); `docs/TODO.md`
- Create: `packages/prefs-editor/src/PrefSchemaEditor/enumParents.test.tsx`, `scripts/bench-prefs-weights.mjs`, eight changesets

- [ ] **Step 1: Write failing tests** in `enumParents.test.tsx`: `an option's parent can be picked from the other options and the groups`; `a group can be added, renamed, and removed, and its members follow the rename and lose the parent on removal`; `editing a label keeps parent and groups`; `the generated code includes both`; and `a leaf's layers can be edited as a list of names, survive every other edit, and are in the generated code`.
- [ ] **Step 2:** Run it: FAIL. Implement. Run it: PASS. Commit `prefs-editor: edit an enum's groups and parents`.
- [ ] **Step 3: README.** A "Following a parent" section after the stored-value paragraphs: the `lineage` option, enum `parent` and `groups`, `origin`, `overrides`, scoped `reset`, `cascade`, `PREF_ELSE` in `at`, and the scoped form, with the `where` example. Examples typecheck as the README's others do.
  Then a "Several sources" section: `layers`, `writes`, a leaf's `layers`, `origin().layer`, `holding`, `blocked`, `lock`, `setLayer`, `prefsFile`, and the form's `layer`, with the flags/project/user/shipped example. It says a lock is a rule the app keeps, not security.
- [ ] **Step 4: Bench.** `bench-prefs-weights.mjs` times `store.get(path, { weights })` for a two-selector pref with no lineage, and the same with a four-level one; 5 runs of 200,000 reads; and, in the same script, opening a 200-leaf store and one `set`, with one layer and with four, and a weighted read with four. Run it with `onto do --kind bench` at the merge-base and at the tip, on the same node, one after the other. Keep the raw runs beside the script. One layer with no lineage must be within the runs' own noise on every line; if it isn't, fix it before merging.
- [ ] **Step 5: Changesets**, all `minor`, one change each, tagged `new api`: options that follow a parent (prefs-schema, prefs); `origin`, `overrides`, and scoped `reset` (prefs); `PrefsForm` scopes (prefs, ui); enum groups in the editor (prefs, prefs-editor); a store over several layers (prefs-schema, prefs); locks (prefs); `prefsFile` (prefs); `PrefsForm` layers (prefs, ui). `npm run check:changesets` passes.
- [ ] **Step 6:** Delete both P1s (grouped scopes, and one store over several sources) from `docs/TODO.md`, and this plan. `npm run typecheck:packages -- prefs-kernel prefs-schema prefs storage ui prefs-editor labkit theme` and `npm run typecheck`, eslint on the named files, and `check:size` pass. Commit.
- [ ] **Step 7:** `npm run check:unnameable -- --build packages/prefs-kernel packages/prefs-schema packages/prefs packages/storage packages/ui packages/prefs-editor` passes, on the fleet. Report the branch ready for the next batch, with the bench numbers.
