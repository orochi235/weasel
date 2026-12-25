# Prefs lineage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An option of a scoped pref can have a parent whose value it follows, and `PrefsForm` can edit one option at a time showing what follows and what differs.

**Architecture:** Storage stays `{ $by, $in, $else }`. The one lookup, `prefScopeMember`, walks a chain of option ids instead of trying one; every reader is handed the chain. The store adds origin, overrides, and scoped reset on top, `usePrefsState` turns those into one `form.scope` object, and the form draws it by rewriting the schema it draws.

**Tech Stack:** TypeScript, React, vitest, the repo's seeded property tests (`*.pbt.test.ts`).

**Spec:** `docs/superpowers/specs/2026-12-24-prefs-lineage-design.md`. Read it before any task; it holds the reasons.

## Global Constraints

- A schema with no parents reads, writes, and stores exactly what it does today. Existing prefs, prefs-schema, and ui Prefs tests pass **unchanged**.
- No migration of stored values. Every existing export keeps its signature; new arguments are optional and last.
- An edit in one scope changes only that option and those following it.
- New names say **lineage** and **follows**; "inherit" already means auto here.
- Option ids come from the app: read and write them with `getOwn` / `setOwn` (`@weasel-js/registry`), never bare indexing.
- Work in a worktree, branch `prefs-lineage`. Commit messages end with the session's attribution line.
- Locally run one test file at a time: `npm test -- <file> --maxWorkers=1` inside its package. More than one file goes to the fleet as one `onto do --kind test` job. No local full suites, builds, or dev servers from agents.
- No inline scripts or heredocs in shell calls; write a file and run it.
- Files stay under 400 lines and functions under 120 (`npm run check:size`). `store.ts` is at 344 and `PrefsForm.tsx` at 376, so new logic goes in new files.

## Review Focus

1. An admitted id that is also an `Object.prototype` name (`constructor`, `__proto__`): reads, writes, and resets as any other id. Task 1.
2. Stored ids the app no longer knows: they read, don't warn, and are left out of what the form lists. Tasks 3 and 5.
3. `parentOf` throws, or returns the id itself: the read doesn't throw; that option has no parent, with one warning. Task 1.
4. Parents change while a row is being edited: the edit lands on the option it began on. Task 5.
5. Two scopes edited in quick succession with a debounced text field: neither write is lost or lands on the other. Task 5.

---

### Task 1: The chain, in prefs-schema

**Files:**
- Create: `packages/prefs-schema/src/lineage.ts`, `packages/prefs-schema/src/lineage.test.ts`
- Modify: `packages/prefs-schema/src/scope.ts`, `schema.ts` (enum), `judge.ts` (`scopedValue`), `index.ts`, `internal.ts`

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
- [ ] **Step 2:** `npm test -- src/lineage.test.ts --maxWorkers=1` in `packages/prefs-schema`. Expected: FAIL, `./lineage` not found.
- [ ] **Step 3: Implement** as above. In `judge.ts`, build the chain from the schema's enum leaves only; conditions read values already folded for admitted selectors.
- [ ] **Step 4:** Run `lineage.test.ts`, then `scope.test.ts`, then `scopeSpec.test.ts`, one at a time. Expected: PASS, the last two unedited.
- [ ] **Step 5: Commit** `prefs-schema: a scope reads up a chain of options`.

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
- [ ] **Step 5:** Both files pass; then the whole of `packages/prefs` and `packages/prefs-schema` as one fleet job, with no existing test edited. Expected: PASS.
- [ ] **Step 6: Commit** `prefs: a store reads scoped values through their parents`.

### Task 3: Origin, overrides, scoped reset, cascade

**Files:**
- Create: `packages/prefs/src/scopeQueries.ts`, `packages/prefs/src/scopeReset.ts`, `packages/prefs/src/store.origin.test.ts`, `packages/prefs/src/store.lineage.pbt.test.ts`
- Modify: `packages/prefs/src/{store,storeWrites,index}.ts`

**Interfaces — produces, on `PrefsStore`:**

```ts
export interface PrefOrigin { from: 'value' | 'proposed' | 'default' | 'auto'; at: PrefSelection }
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
- [ ] **Step 2: Write the failing property test** `store.lineage.pbt.test.ts`, following `scope`'s fixtures in `packages/prefs-schema/src/testing/pbt.fixture.ts`. Random schemas of one or two selectors (open, closed, proposed, `defaultScope`), random forests of up to 12 ids and 4 levels, random writes. A reference walk of about 20 lines lives in the test. Properties: `get` equals the reference; `get` at `origin.at` equals `get`; `set` then `get` at one `at` agree; `resetReading` equals `get` after `reset`; after `cascade`, each option below reads the written value unless proposed; a write at an option changes no option whose origin was not that slot.
- [ ] **Step 3:** Run each. Expected: FAIL, `origin is not a function`.
- [ ] **Step 4: Implement.** Queries in `scopeQueries.ts`, clearing in `scopeReset.ts`; `store.ts` only wires them.
- [ ] **Step 5:** Both files pass; then `WEASEL_PBT=1` on the property file and all of `packages/prefs`, as one fleet job. Expected: PASS.
- [ ] **Step 6: Commit** `prefs: ask where a scoped value comes from, and put one option back`.

### Task 4: The form binding

**Files:**
- Create: `packages/prefs/src/formScope.ts`, `packages/prefs/src/formScope.test.tsx`
- Modify: `packages/prefs/src/hooks.ts`, `react.ts`, `index.ts`

**Interfaces**
- Consumes: Task 3's store methods.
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
usePrefsState(store, options?: { scope?: PrefsScopeOptions })
```

`rows` has an entry for each leaf split by the selector and no other. `label(PREF_ELSE)` is `sharedLabel`, default `'All'`. `label` left out gives an enum's option or group label, else the id. Every write and reset uses `at = { [selector]: option ?? PREF_ELSE, [each outer selector]: PREF_ELSE }`. A row is held by a selector when `origin` read under the current options names an outer option other than `PREF_ELSE`.

- [ ] **Step 1: Write failing tests:**
  - `values, onChange, onReset, and isAtReset are the scope's`.
  - `the selector's own leaf keeps its current option in values`.
  - `rows says own, from, afterReset, and differ` at `weasel`, `weasel/ui`, and All, on Task 3's data.
  - `held` for each of the three reasons; `an outer selector holding nothing does not hold the row, and an edit lands at the option` (scopes `[look.mode open, where]`, mode `dark`: after `onChange` at `ui`, `$in.dark` is absent and `get` at `ui` under mode `light` reads the new value).
  - `an auto row is held below All and not at All`.
  - `a label of undefined drops the id from differ`.
  - `form is stable`: rerendering with an equal scope gives the same `form`; a write to another store's prefs doesn't change it.
  - `no scope option gives today's binding`, with no `scope` key.
- [ ] **Step 2:** `npm test -- src/formScope.test.tsx --maxWorkers=1`. Expected: FAIL.
- [ ] **Step 3: Implement.** `formScope.ts` holds a pure `prefScopeRows(store, options)`; the hook memoizes it on the store's snapshot objects and the scope's fields, not on the options object.
- [ ] **Step 4:** Run it, then the existing hooks tests. Expected: PASS.
- [ ] **Step 5: Commit** `prefs: usePrefsState binds a form to one scope`.

### Task 5: The form draws a scope

**Files:**
- Create: `packages/ui/src/components/Prefs/scopeSchema.ts`, `ScopeNote.tsx`, `Scope.module.css`, `Prefs.scope.stories.tsx`, `PrefsForm.scope.test.tsx`, `PrefsForm.scope.browser.test.tsx`
- Modify: `PrefsForm.tsx`, `PrefsRow.tsx`, `splitRows.ts`, `PrefsDialog.tsx` in the same folder

**Interfaces**
- Consumes: `PrefsFormScope`, `PrefScopeRow` from Task 4.
- Produces: `PrefsFormProps { scope?: PrefsFormScope; onScopeChange?: (option: string | undefined) => void }`, and

```ts
/** `schema` as a scope draws it. Below the shared value: leaves with no row dropped, with groups left holding no split pref.
 *  Anywhere: held leaves marked `readout`. The same object when nothing changes. */
export function scopeSchema<T extends PrefGroup | PrefSection>(schema: T, scope: PrefsFormScope, over?: PrefGroup | PrefSection): T;
```

Marking a held leaf `readout` is what makes a heading's reset skip it (`sourceResetPlan` leaves readouts alone). Text leaves stay in a group that survives; actions go. An alias is judged by its target. `over` is rewritten too.

**Copy, exact:** follows: `from {label}`. Own: `{label}: {value}`, reset named `Follow {label} again`; where the schema gives a value, reset named `Reset to {value}`. Held: `from {label}`, `auto, from {sharedLabel}`, `from {selector name}: {option label}`. Differ: up to three names, then `and {n} more`, then `differs` for one or `differ` for several. A value is shown as the kit's auto readout shows it; a kind with no such text shows the label alone.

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
- [ ] **Step 2: Write failing browser test** `PrefsForm.scope.browser.test.tsx`: `a following row is dashed and an own row is not`; `the note sits at the row's inline end in rtl`; `a long note truncates before the control shrinks`.
- [ ] **Step 3:** Run the first locally and the second on the fleet by its file. Expected: FAIL.
- [ ] **Step 4: Implement.** `ScopeNote` is the row's hint. Read `docs/traps/css-theme.md` before the stylesheet and `docs/traps/testing.md` before the browser test.
- [ ] **Step 5: Write the story** `Prefs.scope.stories.tsx`, `StopGates`: skulkr's gates (Unseen, Next new, Price, Most passes) for All, two repositories, and areas under one, with the app's own switch. It contains no code about following, origins, or differing; that is the spec's closing condition.
- [ ] **Step 6:** New tests pass; every existing file in `components/Prefs` passes unedited, as one fleet job.
- [ ] **Step 7: Commit** `ui: PrefsForm edits one scope and shows what follows`.
- [ ] **Step 8: Show Mike the story**, light and dark. The dashed row and the notes are a proposed look; the branch doesn't merge until Mike has seen it.

### Task 6: The schema editor, docs, and landing

**Files:**
- Modify: `packages/prefs/src/edit/kindSchemas.ts`, `kindAttrTable.ts`, and `packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx` as the option fields need; `packages/prefs/README.md` ("Scoped prefs"); `docs/TODO.md`
- Create: `packages/prefs-editor/src/PrefSchemaEditor/enumParents.test.tsx`, `scripts/bench-prefs-weights.mjs`, four changesets

- [ ] **Step 1: Write failing tests** in `enumParents.test.tsx`: `an option's parent can be picked from the other options and the groups`; `a group can be added, renamed, and removed, and its members follow the rename and lose the parent on removal`; `editing a label keeps parent and groups`; `the generated code includes both`.
- [ ] **Step 2:** Run it: FAIL. Implement. Run it: PASS. Commit `prefs-editor: edit an enum's groups and parents`.
- [ ] **Step 3: README.** A "Following a parent" section after the stored-value paragraphs: the `lineage` option, enum `parent` and `groups`, `origin`, `overrides`, scoped `reset`, `cascade`, `PREF_ELSE` in `at`, and the scoped form, with the `where` example. Examples typecheck as the README's others do.
- [ ] **Step 4: Bench.** `bench-prefs-weights.mjs` times `store.get(path, { weights })` for a two-selector pref with no lineage, and the same with a four-level one; 5 runs of 200,000 reads. Run it with `onto do --kind bench` at the merge-base and at the tip, on the same node, one after the other. Keep the raw runs beside the script. No lineage must be within the runs' own noise; if it isn't, fix it before merging.
- [ ] **Step 5: Changesets**, all `minor`, one change each, tagged `new api`: options that follow a parent (prefs-schema, prefs); `origin`, `overrides`, and scoped `reset` (prefs); `PrefsForm` scopes (prefs, ui); enum groups in the editor (prefs, prefs-editor). `npm run check:changesets` passes.
- [ ] **Step 6:** Delete the P1 from `docs/TODO.md`, and this plan. `npm run typecheck:packages -- prefs-schema prefs ui prefs-editor labkit theme`, eslint on the named files, and `check:size` pass. Commit.
- [ ] **Step 7:** `npm run check:unnameable -- --build packages/prefs-schema packages/prefs packages/ui packages/prefs-editor` passes, on the fleet. Report the branch ready for the next batch, with the bench numbers.
