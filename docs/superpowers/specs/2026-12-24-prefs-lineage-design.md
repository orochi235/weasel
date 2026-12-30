# Prefs: scoped values that follow a parent

Status: approved by Mike, 2026-12-24. Closes the P1 "prefs: grouped scopes that inherit, as skulkr has them" in `docs/TODO.md`.
`2026-12-25-prefs-layers-design.md` (approved) builds on this and lists what it changes here; read both before building.

## Intent

A scoped pref holds one shared value and one per option of its selector, with nothing between them. Mike asked for
"skulkr-style grouping and inheritance". skulkr does it by hand twice: tiers resolve by the longest covering id prefix
(its `src/tiers.mjs`), and the Agents and Gates tabs edit one table for all repositories or for one, marking what a
repository overrides (its `dashboard/src/audits/GatesTab.tsx`).

## Goals

1. An option can have a parent, to any depth. It reads the nearest value on the way up.
2. The store says where a value came from, which options below hold their own, and can put one option back to following.
3. `PrefsForm` can edit one scope at a time and shows all of that, with no inheritance code in the app.

**Done when** a pref resolves through three levels in the store, and a story with the Gates tab's behavior is built from
`PrefsForm` with no inheritance code of its own.

**Not goals:** a UI for making groups; a scope picker component (the app has its own switch); converting skulkr;
renaming an option's stored values when the app renames its id; auto per option; `PropertyPanel`, `PrefsBar`, and menus drawing scopes.

**Must not happen:** a schema with no parents reading, writing, or storing anything differently from today; a stored
value needing migration; an edit in one scope silently changing another.

## Approaches

- **A. Options have parents; storage stays flat (picked by Mike, 2026-12-24).** Only the lookup changes. Any depth, no
  migration, and changing a parent rewrites nothing. Its cost: each reader of a stored scope needs the lineage.
- **B. One selector per level.** Fixed depth, and an option's own value would have to split further, which changes the
  stored shape.
- **C. One store per level, stacked.** Suits levels kept in separate files, but a pref can't say which selectors it
  varies by, and changing a parent touches several stores.

## Words

"Inherit" already means *auto* in this code (`canInherit`, `inheritHint`). New API says **lineage** for the parents and
**follows** for an option with no value of its own.

## Declaring parents

**An admitted selector** (its options are named by the app) gets them from a store option beside `blends`:

```ts
type PrefParentOf = (option: string) => string | undefined;
type PrefLineage = Readonly<Record<string, PrefParentOf | {
  parentOf: PrefParentOf;
  subscribe: (changed: () => void) => () => void;   // for parents that change while the store is open
}>>;

openPrefsSync(GATES, { storage, prefix: 'gates', lineage: { where: parentOf } });
```

`createPrefsStore`, `openPrefs`, `openPrefsSync`, and `usePrefsStore` all take it. Components sharing a
`usePrefsStore` share the first one's lineage, as they do its other options.

**An enum selector** declares them in the schema: an option may name a `parent`, which is another option or one of the
enum's new `groups`. A group is `{ value, label, parent? }`. It can hold a pref's value but can't be chosen as the
enum's own value, and no control offers it. A `lineage` entry for an enum selector is ignored with a warning.

The store warns once, and carries on, for: a parent that is neither an option nor a group; a group with an option's
name; a cycle (the walk stops at the first repeat); an option named `$else`, which is reserved.

## Reading

For the option asked for, then each ancestor in turn, take the first of: its stored value, or the value a closed list
proposes for it. With none, take the shared value, then the default. So a nearer proposed value beats a farther stored one.

- An ancestor or option that a closed list leaves out is skipped. It has no value of its own to hold.
- Weighted reads resolve each weighted option this way, then blend as now.
- Nested selectors walk separately, outermost first, as now.
- The lookup takes the lineage as an optional argument and with none does exactly today's work. Every reader passes it:
  the store, `prefsCss`, the condition reader in `judge.ts`, and the split rows. `prefsCss` writes no block for a group,
  since nothing can be set to one.
- `repairScope` keeps an enum group's stored value; today it would drop it as no option.

## Writing

`set(path, value, { at })` writes the named option's own value, as now. An option a closed list leaves out writes where it reads:
its nearest listed ancestor, else the shared value. A value equal to the parent's is still an override.

New:

- **`at: { where: PREF_ELSE }`** names the shared value. An admitted selector left out of `at` already means that, but an
  enum selector left out means its current option, so today its shared value can't be named.
- **`reset(path, { at })`** puts the named option back as its schema has it: following, or, where `defaultScope` gives it a
  value, at that value. It never pins a clearable pref empty, which `set(path, undefined, { at })` can do when it clears the
  last value. An option a closed list leaves out has no value of its own, so there it does nothing, rather than clear its
  ancestor's. `path` may be a group, as now; prefs in it not split by a selector `at` names are skipped, since resetting one
  would change every scope. If what is left is what an unset pref holds, the record is deleted; a pref that starts auto stays
  pinned instead, since only an unscoped `reset` returns to auto. `reset(path)` alone is unchanged.
- **`cascade: true`** on `set` and `reset` also resets, in that sense, every option below the one written (every option, at the
  shared value). So values the schema gives stay. All of it is one change to subscribers. It applies along the selectors
  `at` names.
- **`isAtReset(path, { at })`** is whether that `reset` would change nothing.

## Asking

```ts
interface PrefOrigin {
  /** `proposed`: the schema gives it, by a closed list or `defaultScope`. */
  from: 'value' | 'proposed' | 'default' | 'auto';
  /** For each selector met on the way, outermost first, the option that supplied the value, or `PREF_ELSE` for the shared one. */
  at: PrefSelection;
}

store.origin(path, { at? }): PrefOrigin;
store.overrides(path, selector, { at? }): readonly string[];
```

`origin('max', { at: { where: 'weasel/ui' } })` is `{ from: 'value', at: { where: 'weasel' } }` when weasel supplies it. With two
selectors, `at` answers for each, so a form scoped by one reads its own answer.

`overrides` lists every option below the one `at` names for `selector` that has its own value, stored or proposed, in
stored order, then proposed ones in schema order; at the shared value, every such option. It takes the selector by name,
unlike the example Mike saw, because `at` can name several.

The first write to a pref copies its whole `defaultScope` into the record, so stored and proposed are told apart by comparing:
a stored value equal to the one `defaultScope` gives the same option counts as proposed. Someone who chose that same value can't
be told apart, and nothing they see depends on it.

## When parents change

A lineage with `subscribe` tells the store when parents change. The store rereads and tells subscribers of each leaf whose current
value changed. It tells them even when none did, with an empty list, since a value read with `at` may have. It
unsubscribes on `close`. A plain function is taken never to change.

## The form

```tsx
const { form } = usePrefsState(store, { scope: { selector: 'where', option, label } });
<PrefsForm {...form} onScopeChange={setOption} />
```

`option` left out is the shared value. `label` gives an id its display text, and defaults to the id, or to the option's
or group's label for an enum. Where it returns `undefined` the form leaves that id out of what it lists, which is how an app hides
options that no longer exist. The shared value is called `sharedLabel`, default "All".

With `scope`, `form.values`, `onChange`, `onReset`, and `isAtReset` read and write at that option, and `form.scope` holds each
leaf's origin and overrides. `values` must be the same object until something changes: `store.values({ at })` builds a new one per
call, which would loop `useSyncExternalStore`, so it is cached per snapshot and selection.

The selector's own row, and any `showIf` or `enableIf` that reads it, use its real current option, never the scope being
edited: a form can edit Light's values while the app shows Dark. (`store.values({ at })` itself still reads the selector as the
option named, as now; for a group or `PREF_ELSE`, which it can't be set to, it reads the current option.)

```
All › weasel › [ ui ▾ ]               the path; the last opens every place as a tree

• Limit      [ 4 ]    ↺ 2 in weasel    its own value; follow again, and the parent's
  Passes     [ 10 ]     from All       follows
  Price      [ 1.5 ]    from All | 3 in ui.Slider   one below holds its own; each name goes there
```

- **Own value:** a dot before it, its name and value bold, then the reset control and what it would read after one. The reset is labeled "Follow ui
  again", or "Reset to 2" where the schema gives this option a value.
- **Follows:** muted, and "from" the ancestor that supplies it. The control stays live, and an edit overrides.
- **Children with a value of their own:** at most three, each with its value, then "and 4 more", which opens a menu of the rest. Each
  calls `onScopeChange`. A kind with no text for its value says "ui.Slider differs".
- **A list or an object** has its reset and note on the line of its name, and its parts under that. Every control starts at one edge.
- **The place** is the app's to draw, with `PathPicker` and `prefScopeCounts` for how many are set at each.
- **At the shared value,** reset clears only the shared value. Today's row reset would clear every option's too.
- **Prefs not split by this selector** are drawn only at the shared value. Below it they are hidden, as is a group left with nothing
  in it, because editing one there would change every scope.

A row is **read-only** where an edit couldn't stay in the scope. It says why, and a heading's reset skips it:

- **A closed list leaves this option out:** "from ui", with the name a button that goes there.
- **The pref is auto,** below the shared value: "auto, from All". An edit would pin the whole pref and move every other scope from
  the computed value to the default. Its auto toggle is offered at the shared value.
- **An outer selector's current option holds the value,** stored or proposed: "from Mode: Dark".

Where a pref has outer selectors and none holds the value, the form names `PREF_ELSE` for each of them in `at`. Otherwise `set`
fills them in with their current options, and an edit at `ui` would be stored for Dark, whatever `where` is.

- **Split rows** leave out the form's own selector and still open for the others.
- **Disabled, read-only, and `showIf`** work as now, judged against the scope's values.
- **Changing `option` mid-edit:** the edit in progress settles into the scope it began in. Focus stays on the same row's control if
  the row is still drawn, else goes to the form.
- **Accessibility:** the follow and differ text is part of the row's description, so it isn't conveyed by the dash alone.
- **Right to left:** the hint, reset, and mark use logical sides.

`PrefsDialog` passes these props through. The dashed mark and hint are a proposed look, shown in a story for Mike before it merges.

## Other packages

- **labkit:** nothing. It declares scopes with `.per()`, which is unchanged, and opens no prefs store.
- **prefs-editor:** an enum option's `parent` and an enum's `groups` can be edited and survive every other edit.
- **theme:** `packages/theme/src/prefs/pins.ts` builds scopes for a form; check it reads the same with no lineage.

## Tests

- **Differential, over random schemas, lineages, and stored values:** a read equals a plain reference walk; after `reset` at an option it
  reads its parent's value (absent a proposed or default one); after `cascade` every option below reads the written value, except
  where proposed; `origin` read back gives the value `get` gives; `set` then `get` at the same `at` agree.
- **No lineage:** the existing prefs, prefs-schema, and ui Prefs suites pass unchanged.
- **CSS:** each option's block equals `get` at that option.
- **One scope only:** for every row state, an edit and a reset in the form change what no other option reads, except those that
  follow the one edited.
- **Form:** the states listed above, plus undo through the app's own history, aliases, and keyboard use of the differing names.
- **Cost:** a weighted read with no lineage, before and after, on one fleet node. Weighted reads run every frame during a transition.

## Left to the builder

File layout, internal names, how chains are cached, the wording of warnings, and how the work splits into commits. Every existing export
keeps its signature; new arguments are optional.
