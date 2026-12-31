# 20. Schemas and stores

So far, how you set Stoat up disappears with the browser tab it's running in. If you turn snapping off and widen the
panels, refreshing will clobber your changes. This chapter gives Stoat **preferences**, a user's own settings, kept
across reloads. Set "Major line every" to 4 and the darker grid lines close up. Untick "Snap" and "To other boxes"
goes gray beside it. Pick a "New box fill" and the next box drawn with the box tool takes it. Drag the seam beside
the panels, and their width is a preference too. Reload, and all of it is as you left it; "Reset preferences" puts it
back. The "Grid" select becomes a field that reads a typed length: `0.25in` sets the spacing to 24 pixels, as one
"Grid" entry in the history.

```weasel-embed
chapter: 20
width: 832
height: 628
```

The settings are declared once, as a **schema**, in `prefs.ts`. The schema says what each setting is: its kind, its
default, its range, and when it applies. Everything that handles settings reads it, so the behavior above comes
from the declarations. "To other boxes" grays out because its group declares a condition. "Reset preferences" knows
what to go back to because each setting declares a default. "Major line every" stops at 10 because it declares a
range. This chapter puts a control on each setting by hand, in `PrefsBar.tsx`; Chapter 21 draws the same schema as a
preferences dialog, with no code per setting.

A **store** holds the settings' values and writes them to `localStorage`, and Stoat reads it through React hooks.
Preferences live beside the document, never in it: "Save" writes none of them, and undo does not reach them. The
grid's spacing stays in the document, as Chapter 11 made it, because whoever opens the file should see the grid it
was drawn on. How that grid is shown, the colors new boxes get, and whether drags snap belong to the person at the
keyboard, whatever file is open.

## A schema is data

A prefs schema is a tree of plain objects. Its leaves are the settings, each one value with a kind, a
name, and a default:

```ts
--8<-- "stoat/src/steps/20-schemas/prefs.ts:prefs-schema"
```

The `pref` builders from `@weasel-js/prefs` only save typing: `pref.boolean('Snap', true)` returns `{ kind:
'boolean', name: 'Snap', description: '', default: true }`, and a schema written out by hand works the same. Nothing
in Stoat's schema is code, so it survives `JSON.stringify`, which lets a schema be stored, sent, edited by a tool,
and drawn by any surface that reads the format. A few optional fields do take a function, such as `minAt`, a bound
read from the values beside the leaf, and a schema that uses one gives that up.

The kinds a leaf can be:

| Kind | Holds |
|---|---|
| `number` | A number, with optional `min`, `max`, `step`, and a unit. |
| `boolean` | On or off. |
| `string` | Free text. |
| `enum` | One of a list of options. |
| `color` | A CSS color, kept as written. |
| `paint` | A whole paint: a color, a pattern, or a gradient. |
| `quantity` | A number kept with the unit it was given in. |
| `field` | The path of another leaf in the same schema. |
| `object`, `list`, `map`, `union` | Structured values: an object with fields, an array, a record, or one of several tagged shapes. |

There are also leaves that hold no value, such as a button that fires an action or a line of text, which a form
draws but a store neither reads nor writes. Every leaf carries a `name`, the label a person sees, and a
`description` for a tooltip, and any leaf may carry `tags`, extra words a search finds it by.
[Schemas](reference/12-settings/01-schemas.md) lists every kind and field.

A number's range is `min` and `max`, in the unit it is stored in, with `step` for the size of one step. "Major
line every" runs from 2 to 10. Its control is the kit's `NumberField`, given the label, range, and step from the leaf
rather than repeating them:

```tsx
--8<-- "stoat/src/steps/20-schemas/PrefsBar.tsx:accent-field"
```

The field clamps what is typed to that range before writing it. The store clamps it again when it reads it (see
"A store" below).

## Shape

The branches of a schema are **groups**. A group's key is a segment of its leaves' paths, so the leaf `accentEvery`
in the group `grid` lives at the **path** `grid.accentEvery`, and its value nests the same way. The root is a group
too, named `''` here because it needs no heading. The other kind of branch, a **section**, is a heading over leaves
that adds nothing to their paths. Stoat's preferences have none, but Chapter 21's property schemas use them.

Paths and values are typed from the schema. Because `pref.group` keeps its children's literal keys,
`PrefPath<typeof STOAT_PREFS>` is the union of its leaves' paths, `PrefValueAt<S, 'snap.on'>` is `boolean`, and
`PrefValuesOf<S>` is the whole value tree. A misspelled path is a compile error at every call that names it.

## Conditions

Leaves and groups can also carry **conditions**. For instance, the `snap` group carries `enableIf: { path: 'snap.on'
}`: everything in it is disabled while that leaf is off. `showIf` takes the same data and hides a node rather than
disabling it, and `disabledReason` gives a disabled leaf the sentence its tooltip shows.

A condition is made of **tests**. A test names a path and compares what is there: `is` and `isNot` for a value, `in`
for any of several, `above`, `below`, `atLeast`, and `atMost` for a number, and no operator at all for "is set".
`{ all: [...] }`, `{ any: [...] }`, and `{ not: c }` combine them.

A condition on a group would disable the leaf it reads, which could then never be turned back on. So that leaf is
the group's **switch**, spared by its own group's condition: "Snap" stays live while "To other boxes" grays.

What a condition comes to is a node's **status**, `{ shown, enabled }`, which takes the conditions of every group
above it into account. `prefStatusAt(schema, path, judge)` computes it, and the judge evaluates conditions against a
set of values. `PrefsBar` calls it for each of the kit's `Checkbox`es, judging against the store's current values:

```tsx
--8<-- "stoat/src/steps/20-schemas/PrefsBar.tsx:pref-checkbox"
```

## Numbers with units

The "Grid" field on the toolbar edits the document rather than a preference, and it needs something the other controls
don't. The grid's spacing is a length, and a person may think of it in pixels, inches, or millimeters.

`@weasel-js/quantity` is the package for numbers with units. A **quantity** is a number, or a number tagged with a
unit and a **display**: plain data saying how it shows, how a screen reader says it, and how typed text reads back.
`unit('px')` is the display for a length in pixels; `fraction()`, `percent()`, and `duration()` are others.
`qty(value, display)` wraps a value in a view whose `text` is the shown form and whose `parse(text)` reads typed
text, `NaN` when it does not read. The kit's `UnitField` is a text field over that pair: it shows its `value` through
its `display`, reads what is typed back through it, and hands `onChange` a number.

A unit display's `accepts` says what may be typed: each unit mapped to how many of the shown unit it holds.
`CSS_LENGTH_UNITS` is that table for CSS's absolute lengths in pixels, so the field reads `0.25in` as 24 and `5mm`
as about 18.9. At 100% zoom a world unit is a pixel, so the field's value is already in world units, and it writes to
the document through the same batch Chapter 11's select used. A `UnitField` writes on Enter and on leaving the field,
and by default also when typing pauses; `settleWhenIdle={false}` turns that off, so one edit is one history entry:

```tsx
--8<-- "stoat/src/steps/20-schemas/GridField.tsx"
```

```tsx
--8<-- "stoat/src/steps/20-schemas/Stoat.tsx:grid-spacing"
```

A unit display also reads compound text, such as `1in 4px`. For arithmetic and mixed fractions (`1 1/2in`),
`resolveUnitExpr` works out `+`, `-`, `*`, `/`, and parentheses over tagged numbers. A schema's number leaf can take a
unit too, `prefUnit(system, unit)`, which keeps the stored value in one unit while a form shows and reads another.
[Numbers with units](reference/02-foundations/05-numbers-with-units.md) lists every display and system. Chapter 23
covers a document's own units, such as a container measured in millimeters inside a page measured in inches.

## A store

The spacing has the document to live in. The preferences need a place of their own, which is a store: it holds one
schema's values. `openPrefs(schema, { storage, prefix })` opens one over a storage adapter and resolves once it has
read what was there; `openPrefsSync` does the same at once over an adapter that can read synchronously, such as
`localStorageAdapter`. A React app uses `usePrefsStore`, which opens the store during the first render, so that render
has values, and closes it, sending its last writes, when the component unmounts:

```ts
--8<-- "stoat/src/steps/20-schemas/prefs.ts:stoat-prefs"
```

**Components naming the same storage, prefix, and schema share one store.** Stoat's insert dep calls
`useStoatPrefs()` too, and gets the store `Stoat` opened. `storage` and `schema` are compared by identity, so both
live at module level, never in a render body.

The store keeps **one record per leaf**, under the prefix and the leaf's path: `stoat.prefs.grid.accentEvery`. A leaf
with no record reads its default. `get(path)` reads a value. `set(path, value)` writes one, which reads back at once
and reaches storage a moment later. `subscribe(listener)` hears a list of changes, each `{ path, value, origin }`,
with the origin `'remote'` when another tab wrote it.

**Reads repair, and never write the repair back.** A record can hold a value its leaf does not allow, written by an
earlier build with a wider range, or by another tab running one. Say the record for "Major line every" holds 50.
The field shows 10, because a stored value is read through its leaf and clamped to its range. A value of the wrong
type reads as the default. The record is left as it was, so a later build that raises the maximum finds 50 still
there.

A schema changes between versions of an app. Each record is stamped with the version it was written at, and
`openPrefs` takes `migrations`, a list of functions `(records, auto?, empty?) => void`, where `migrations[i]` takes
records from version `i` to `i + 1` by renaming, transforming, or deleting them in place. Stoat's schema is at its
first version and has none.

Stoat keeps its preferences in one place, but a store can also read several as **layers**, nearest first, such as a
project's own settings file in front of the user's, and one layer can lock a leaf against the others.
[Stores](reference/12-settings/02-stores.md#layers) covers layers, migrations, and settings kept separately for each
option of another setting.

## Auto and reset

Some settings follow a computed value until someone pins them: a label's size that follows its box, say. A leaf
that declares `auto: { on: true }` starts **auto**, reading what its owner computes. `store.setAuto(path, false)`
pins it at the value it shows, and `true` unpins it again. A leaf without `auto` is always pinned, and none of Stoat's
leaves declares it.

`store.reset(path?)` clears the record of every leaf at or under `path`, so each reads as if nothing were stored:
auto where it says `auto.on`, else its default. With no path it resets everything, which is what "Reset
preferences" calls. A form or a panel that keeps its values somewhere other than a store resets by the same rule,
through `resetPlan(node, path, read)`, which answers the writes that put a node back. So "reset" means the same
wherever a schema is drawn.

## Reading in React

`@weasel-js/prefs/react` has a hook for each way of reading:

| Hook | Gives |
|---|---|
| `usePref(store, path)` | `[value, set]` for one leaf, as `useState` would. |
| `usePrefGroup(store, path)` | `[values, set]` for a group: its values as one object, and a setter taking a patch. |
| `usePrefToggle(store, path)` | `{ isSelected, onChange }` for a boolean leaf, and `disabled` while the store would refuse the write. |
| `usePrefsState(store)` | The whole store as state, including `values`. |

Each re-renders its component when what it reads changes, and only then. `Stoat` reads the major-line count as one
leaf and the snap settings as a group, beside the spacing it reads from the document:

```tsx
--8<-- "stoat/src/steps/20-schemas/Stoat.tsx:read-prefs"
```

The values then go where Chapter 19's constants and React state did. The grid preset is rebuilt when the spacing or
the major-line count changes, `snap.on` sets the canvas's `snap` prop, and "To other boxes" picks between two spacing
hints presets, one with its snap sources off, so that holding Alt over a box measures it either way.

Code that runs outside a render needs no hook. The insert dep reads the colors with `prefs.get` inside `commit`,
wherever the insert's own style names none, so a box takes the colors set when it is drawn:

```tsx
--8<-- "stoat/src/steps/20-schemas/BoxInsert.tsx:new-box-data"
```

The panels' width, React state since Chapter 5, is now the leaf `panels.width`. A drag of the seam reports a width for
every pointer move, and a store write for each would be wasteful. So the drag is held in state and the leaf is written
once, when the drag ends:

```ts
--8<-- "stoat/src/steps/20-schemas/prefs.ts:use-side-width"
```

`Stoat` spreads the result onto the kit's `ResizeHandle`. What is shown is not always what is stored: a frame may be
too narrow for the width a person chose. `sideFit.ts` holds the shown width to the room there is and leaves the
record alone, so a wider frame shows the preference again.

## Storage underneath

A store does not talk to `localStorage` itself. It sits on a **record cache** from `@weasel-js/storage`, which
holds every record under the prefix in memory, writes changes out after a short debounce, and hears other tabs'
writes. The cache talks to a **storage adapter**, the one interface every kind of storage implements:

| Adapter | Keeps | Reads at once |
|---|---|---|
| `localStorageAdapter` | One JSON value per record, across reloads. | Yes |
| `indexedDbAdapter` | Structured clones, far more than `localStorage` holds. | No |
| `createMemoryAdapter()` | Values in a `Map`, gone on reload. | Yes |

`defaultStorage()` picks IndexedDB, falling back to `localStorage` where it will not open. It answers
asynchronously, so it suits `openPrefs` rather than `usePrefsStore`. A memory adapter suits a unit test.

A write waiting on the debounce when the page goes away would be lost. `onLeave(fn)` runs `fn` when the page is
hidden or unloaded, the last moment a browser reliably allows, and the record cache registers one itself to send what
is pending. An app with a write cache of its own registers one too. [Storage](reference/02-foundations/06-storage.md)
covers every adapter and the cache's rules.

## Testing the step

```tsx
--8<-- "stoat/src/steps/20-schemas/Stoat.browser.test.tsx"
```

Each test starts by pressing "Reset preferences", since every test shares the page's `localStorage`. The tests
pin that:

- a spacing typed in inches is one "Grid" entry, and moves the grid a box snaps to;
- a major-line count typed past its leaf's range is written clamped;
- a record past the range reads clamped, and is left as it was;
- turning "Snap" off disables the setting under it, and is still off when Stoat is mounted again;
- the box tool paints in the preferred fill, and a reset puts the preference back.

`storedAt` reads the records themselves, which is where a reload would find them. The record past the range
arrives as another tab's write: the test sets it in `localStorage` and dispatches the `storage` event a browser
sends the other tabs.
