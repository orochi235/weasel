---
packages: [prefs-schema, prefs-kernel]
---

# 12.1 Schemas

A **schema** declares settings as plain data: **leaves**, each one setting with a kind, a name, and a default, and
the **groups** and **sections** that arrange them. `@weasel-js/prefs-schema` is the declaration half of
`@weasel-js/prefs`: the `pref` builders, the leaf, group, and section types, units, conditions and the status they
give a node, and repairing a stored value against its leaf. It holds no store, no storage, and no React. A package
that declares settings and leaves storing them to its host (an action's `params`, a tool's options, a node's
properties) depends on this one; `@weasel-js/prefs` re-exports all of it beside the store, so an app that opens a
store imports from there.

| Import | Carries |
|---|---|
| `@weasel-js/prefs-schema` | Everything on this page. |
| `@weasel-js/prefs-schema/internal` | Not public API: the helpers `@weasel-js/prefs` builds its store and edit model on (`formOf`, `partsOf`, `assignPrefValueAt`, `prefLeavesHolding`, `weighScope`, `repairScope`, and others). It changes without notice. |

The package is tier `base`. Its dependencies are `@weasel-js/icons`, `@weasel-js/paint`, `@weasel-js/prefs-kernel`,
`@weasel-js/quantity`, and `@weasel-js/registry`, and it has no peers. Its code imports no React and touches no DOM, and
[§1.2](../01-orientation/02-packages.md)'s map marks it as needing neither.

`@weasel-js/prefs-kernel` is the part underneath, which depends on nothing: every plain kind, the groups, conditions,
units, scopes, and repair. `prefs-schema` re-exports it with the kinds `color`, `paint`, and `quantity`, the unit
catalog's symbols, and the types of icons, ramps, and displays added. Import the kernel only for a schema under
something that is not weasel, or to declare a kind's type ([Custom kinds](#custom-kinds)).

Neighbors: stores, reading and writing, migrations, `AUTO`, and the React hooks are
[§12.2](02-stores.md); kit settings are [§12.3](03-kit-settings.md);
the surfaces one schema draws on are [§12.4](04-one-schema-every-surface.md); editing a schema is
[§12.5](05-editing-a-schema.md). An action's params form is
[§5.3](../05-input/03-actions.md) and the last operation [§6.16](../06-editing/16-the-last-operation.md); displays
and unit systems are [§2.5](../02-foundations/05-numbers-with-units.md); a menu drawn from a group is
[§11.5](../11-app-chrome/05-menus.md). The guide teaches schemas in [Chapter 20](../../20-schemas-and-stores.md).

```ts
import { pref, prefUnit, type PrefGroup, type PrefObject } from '@weasel-js/prefs-schema';
import { METRIC_MM } from '@weasel-js/quantity';

const pen: PrefObject = {
  kind: 'object', name: 'Pen', description: '', default: { width: 1 },
  children: {
    width: pref.number('Width', 1, { min: 0 }),
    nib: pref.section('Nib', {
      angle: pref.number('Angle', 0, { unit: { suffix: '°', scale: Math.PI / 180 } }),
    }, { showIf: { path: 'pen.width', above: 0 } }),
  },
};

export const schema: PrefGroup = pref.group('', {
  view: pref.group('View', {
    grid: pref.boolean('Grid', true, { heading: true }),
    spacing: pref.number('Spacing', 10, { min: 1, unit: prefUnit(METRIC_MM, 'cm', { places: 1 }) }),
  }, { as: 'panel', enableIf: { path: 'view.grid' } }),
  pen,
});
```

`view` is a group, so `view.grid` and `view.spacing` are paths. The section `nib` adds nothing to a path: its leaf
is the field `angle` of the object at `pen`. `spacing` is stored in millimeters and shown in centimeters, and
`angle` stored in radians and shown in degrees. The group's `enableIf` reads `view.grid`, which makes that leaf the
group's switch: it stays live while the rest of the group is disabled.

## Leaves

A leaf is plain data; `pref` writes the literal a hand would. `pref.group('View', { grid: pref.boolean('Grid',
true) })` is `{ name: 'View', children: { grid: { kind: 'boolean', name: 'Grid', description: '', default: true } } }`,
and nothing reads a schema differently for how it was written.

| Builder | Makes |
|---|---|
| `pref.group(name, children, options?)` | A `PrefGroup`. Its children's key types are kept (`const`), so paths and values are typed from it. |
| `pref.section(name, members, options?)` | A `PrefSection`. |
| `pref.number(name, def, rest?)` | A `number` leaf. |
| `pref.boolean(name, def, rest?)`, `pref.string(…)`, `pref.color(…)` | A leaf of that kind. |
| `pref.quantity(name, def, units, rest?)` | A `quantity` leaf, held in any of the `UnitSystem` `units`: `pref.quantity('Margin', { value: 12, unit: 'mm' }, METRIC_MM)`. |
| `pref.enum(name, def, options, rest?)` | An `enum` leaf. An option given as its value alone is labeled with the value, its first letter raised. |
| `pref.ramp(name, def, ramps, rest?)` | An `enum` whose value is a key of `ramps`, each option drawn as a swatch of its color ramp; `control` defaults to `'select'`. A ramp given as colors alone blends in OKLCH. |
| `pref.action(action, rest?)` | An `action` leaf firing the registered action `action` (`id` or `id:variant`). Its name defaults to empty, which shows the action's own label. |
| `pref.actions(group, rest?)` | An `actions` leaf over the registry's action group `group`. |
| `pref.label(name, rest?)`, `pref.separator()` | A line of text, and a rule. |

`rest` is any of the leaf's other fields (`PrefLeafRest<L>`); `description` defaults to `''`. The kind, name,
default, and the builder's own arguments win over whatever a wider `rest` holds. The other kinds have no builder and
are written as literals.

### The built-in kinds

`PrefKind` names them, `PREF_KINDS` is the same set as a table (a kind added to one is a compile error until added
to the other), `BuiltinPref` is their union, and `PrefLeaf` adds the kinds declared in `PrefHostKinds`.
`PrefFontFamily` and `PrefFontWeight` are declared there too, as `font-family` and `font-weight`, which a form draws as
font pickers. Every kind that holds a value also takes `readout`, drawn showing its value but not editable
(`PrefValueBase`).

| Kind | Type | Holds | Its own options |
|---|---|---|---|
| `number` | `PrefNumber` | A number. | `min`, `max`, `minAt`, `maxAt`, `step`, `control` (`'input'`, `'slider'`), `placeholder`, `display`, `unit`, `measure`, `stops`, `scale`, `endless`, `infinity`, `clearable`. See [Numbers](#numbers). |
| `boolean` | `PrefBoolean` | On or off. | `control`: `'checkbox'`, `'switch'`, or `'toggle'`. `encoding`. |
| `string` | `PrefString` | Free text. | `control`: `'input'` or `'textarea'`. `placeholder`. `maxLength`, counted as an `<input>` counts; a longer stored value reads cut, one shorter where the cut would split a surrogate pair (`prefStringHeld`). |
| `enum` | `PrefEnum` | One option's `value`. | `options`, `groups`, `control` (`'select'`, `'radio'`, `'toggle'`, `'menu'`), `encoding`, `clearable`. |
| `color` | `PrefColor` | Any CSS color string the kit parses, kept as written. The control writes `#rrggbb`, or `#rrggbbaa` with `alpha`. | `alpha`, which offers an opacity control. |
| `paint` | `PrefPaint` | A whole `Paint`: a solid color, a pattern, or a gradient. `null` is no paint. | `alpha`, which offers an opacity control. Edit a paint as a paint, never through `…fill.color`, which reads nothing off a gradient and writes a hybrid. |
| `quantity` | `PrefQuantity` | A number with its unit, `{ value: 12, unit: 'mm' }`, kept in the unit it was given in. A bare number is in the base unit of `units`. | `units` (a `UnitSystem`), `min` and `max` in its base unit, `step` in the unit shown, `display`, `placeholder`. See [Quantities](#quantities). |
| `object` | `PrefObject` | One object; every edit commits it whole. | `children`: leaves and sections by keys relative to the object, a dotted key naming a field of a field. `fromScalar` lifts a scalar a consumer may hold into the object form. |
| `list` | `PrefList` | An array of what `item` holds. | `item`, `minItems` (shorter reads as the default), `maxItems` (longer reads cut), `control`: `'list'` or `'tokens'`, which applies only to plain text entries. |
| `map` | `PrefMap` | A record keyed by undeclared strings. | `item`. |
| `union` | `PrefUnion` | One of several object shapes, told apart by a tag field. | `tag` (dotted for a field of a field), `variants`: an `object` leaf per tag value, whose `name` is what a person chooses and whose `default`, without the tag, is what the value becomes. |
| `field` | `PrefField` | The full path of another field of the same schema. | `kinds`, the leaf kinds it may name (default any). |
| `action` | `PrefAction` | Nothing: a button. | See [Action leaves](#action-leaves). |
| `actions` | `PrefActions` | Nothing: every action of an action group, in registry order. | `group`, and `order`, the keys to draw first. |
| `alias` | `PrefAlias` | Nothing: a second place for another leaf. | `of`, the full path of the leaf it shows. |
| `label` | `PrefLabel` | Nothing: `name` is a line of text, `description` the note under it. | None. |
| `separator` | `PrefSeparator` | Nothing: a rule. | None. |

- **A leaf that holds no value has no path.** `action`, `actions`, `alias`, `label`, and `separator` are not a
  `PrefPath`, and a store neither reads nor writes them (`prefHoldsValue` answers false).
- **`clearable`** on a `number` or an `enum` says the field may hold nothing, which is a state of its own. A
  clearable enum's `default` must be `undefined`: absence is the only stored form of cleared.
- **A `boolean` or `string` whose `default` is `undefined`** starts holding nothing and can be put back there: a
  checkbox steps from not set to on, to off, and back to not set, and an emptied text field writes `undefined`.
- **An `encoding`** bridges a `boolean` or an `enum` whose stored field is something else: `read(stored, siblings)`
  gives what the control shows, and `write(value, siblings)` what to store, `undefined` removing the field.
  `siblings` is the object the leaf is a field of. An enum's `read` may answer `undefined`, which a control shows as
  a mixed selection.
- **A `PrefEnumOption`** is `value`, `label`, and optionally `short`, `icon`, `ramp`, `description`, `disabled`,
  `disabledReason`, and `parent`. A disabled option is one a control reports but cannot author. `parent` is what it
  follows where a pref is split by the enum ([Scoped prefs](#scoped-prefs)): another option, or one of `groups`, each a
  `PrefEnumGroup` (`value`, `label`, `parent`), which the enum is never set to.
- **An alias** answers as the row it draws: `prefAliasedLeaf(alias, target)` is the target under the alias's own
  name, description, access letter, short forms, icon, and disabled reason where it gives them, and its own `pair`,
  `heading`, and `hidden`. `prefAliasTarget(alias, leafAt)` follows an alias of an alias to its end, `undefined` on a
  missing leaf or a cycle. `prefAliasName(alias, target?)` is its name, else the target's, else `Alias`.

### Custom kinds

An app adds a kind of its own by declaring the leaf's interface in the kernel's `PrefHostKinds`, keyed by its `kind`. A
leaf of a kind declared nowhere is a type error, as is a built-in one missing a field its kind needs. TypeScript must be
able to resolve `@weasel-js/prefs-kernel` from the file that declares it, so list it as a dependency:

```ts
import type { PrefValueBase } from '@weasel-js/prefs-schema';

export type PrefDate = PrefValueBase<'date', string>;

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { date: PrefDate }
}
```

What the leaf holds is typed by its interface's `default`, or by the leaf's own where the interface says `unknown`. The declaration is global, so two packages declaring one kind
with different types conflict; a kind that may meet others' takes a prefix (`draw.layers`). A schema read from data is
not checked by the types: cast it, and `prefLeafLacks(leaf)` names a needed field a leaf is missing.

A schema-driven surface hands such a leaf to an app-supplied renderer, and `isBuiltinPref(leaf)` narrows a leaf to the
built-in union so a renderer's switch can tell the two apart. It needs no registration: its value reads as stored, and a
condition may ask only whether it is set.

`registerPrefKind(kind, def)` says how a kind behaves, for everything that reads a schema, and returns a function that
removes it, restoring what it replaced. It throws for a plain kind. Every field of a `PrefKindDef` is optional:

| Field | Meaning |
|---|---|
| `check(stored, leaf)` | What a stored value reads as, `undefined` for one that is not the kind's, which reads as the default. |
| `needs` | The fields a leaf of the kind cannot be read or drawn without, each with what tells it is there. |
| `nullable` | `null` is a value of the kind, as a paint's is "no paint", rather than nothing held. |
| `opaque` | The value has parts no leaf describes, so a path into one is never reported as missing. |
| `compares` | `'string'`, `'number'`, or `'boolean'`: what a condition may compare the kind against. |
| `scalar(held, leaf)` | What a condition compares for a held value, where the kind stores something else. |
| `compound`, `several` | The value is too much for one control on a line; the control is several, so its row is not one `<label>`. |

```ts
import { registerPrefKind } from '@weasel-js/prefs-schema';

registerPrefKind('date', {
  check: (stored) => (typeof stored === 'string' && !Number.isNaN(Date.parse(stored)) ? stored : undefined),
  compares: 'number',
  scalar: (held) => Date.parse(held as string),
});
```

`prefKindOf(kind)` is what was registered, and `isPrefKindKnown(leaf)` whether a leaf is of a plain kind or a
registered one.

## What a leaf carries

`PrefBase<K, Value>` is what every leaf has.

| Field | Meaning |
|---|---|
| `kind`, `name`, `description`, `default` | The kind, the label, longer help for a tooltip or a pane, and what reads while nothing is stored. |
| `tags` | Words the leaf is also found by. A leaf carries its groups' tags too. Unrelated to a union's `tag`. |
| `meta` | The consumer's own data, carried and never read by the kit. Not inherited from groups. |
| `access` | The one letter that picks it in a menu. |
| `hidden` | Hidden from a host's settings UI by default. |
| `showIf`, `enableIf`, `disabledReason` | Drawn only while `showIf` holds; disabled while `enableIf` does not, with `disabledReason` in its tooltip. See [Conditions](#conditions-are-data). |
| `absentIsDefault` | Nothing held means `default`, because whoever reads the value takes it so. A surface over a scene node shows the default only for a leaf that says this, and writes nothing until an edit. |
| `block` | Drawn full width with no label row. |
| `heading` | Drawn in the heading of the group or section holding it. Only a built-in `boolean` or `enum` that cannot go auto fits there; any other leaf stays a row. |
| `icon` | An `IconSpec` naming the leaf. This package draws nothing. |
| `pair` | `{ with, label? }`: this leaf and the ones `with` names, by full path, on one row. Each must follow the one before it among its siblings. |
| `short` | Shorter forms of `name`, longest first, for a surface short of room. `name` stays the accessible name. |
| `auto` | `PrefAuto`: opts the leaf into being auto, reading what its owner computes. `on` starts it auto; `value` is what it reads while auto with nothing computed, `undefined` unset. Without `auto` the leaf can never be auto. |
| `type` | The name of the type the leaf was made from, which a schema editor shows in place of its literal. |
| `scopes`, `defaultScope` | Keep the value separately per option of a selector. See [Scoped prefs](#scoped-prefs). |
| `layers` | In a store of several layers ([§12.2](02-stores.md#layers)), the names of the only ones that may hold it. |

`prefPairRows(leaves)` answers which row each pairing puts a path on, as `{ key, label }`; a leaf already on a row
that declares a pair of its own adds its partners to that row.

`prefValueAbsent(leaf, held)` is true for `undefined`, and for `null` except on a `paint`, where `null` is no paint.
`prefValueOrDefault(leaf, held, { unset? })` is what a surface shows: the held value, else nothing for a clearable
leaf or with `unset`, else the default. `prefIsClearable(leaf)` and `prefIsEncoded(leaf)` tell a leaf that may hold
nothing and one that stores what its `encoding` writes. `prefListHeld(leaf, stored)` is the entries a list reads as
under its `minItems` and `maxItems`: `stored` itself where its length is allowed.

### Numbers

| Field | Meaning |
|---|---|
| `min`, `max` | Bounds, in the stored unit. |
| `minAt`, `maxAt` | A `PrefBoundAt`, a bound read from where the value is held, such as a node's own minimum. Taken with `min` and `max`, the tighter winning. |
| `step` | The step, in the stored unit. |
| `display` | A quantity `Display`: how the value shows, speaks, and reads back. Presentation only. |
| `unit` | A display unit. See [Units](#units). |
| `measure` | `'length'` or `'position'`: a size or a coordinate stored in world units, which a surface over a scene node shows in the unit of the node's unit scopes. Only a position takes a scope's offset. A `unit` of the leaf's own wins. |
| `stops` | Values a slider's drag catches on, in the stored unit. Alt passes them by; a key step crossing one stops there. |
| `scale` | How a slider spaces values: `'linear'` (default), `'log'` for a range above zero, `'sqrt'`, or `{ to, from }`. It moves only where a value sits on the track. A `'log'` track over a range not above zero warns once in development and draws linear. |
| `endless` | `'min'`, `'max'`, or `'both'`: the end that gets a stop for ±Infinity, one step beyond the range. |
| `infinity` | The word infinity shows as. Default `∞`. |

| Function | What it does |
|---|---|
| `prefBoundedNumber(leaf, read)` | `leaf` with `minAt` and `maxAt` read through `read` and folded into `min` and `max`. A bound reading NaN is none; a read bound is held inside the declared ones, so `min` never passes `max`. The leaf itself when it has neither. |
| `prefClampNumber(leaf, n)` | `n` held to `min` and `max`, except an infinity an `endless` end allows. |
| `prefDisplayBounds(leaf)` | `{ min?, max?, step, endless?, stops? }` in the unit shown. `step` defaults to 1. Under a unit's `places`, `min` rounds up and `max` down; a decreasing conversion swaps the ends, `endless`, and the order of `stops`. |

### Quantities

A `number` leaf with a `unit` stores one canonical unit and converts only what it shows. A `quantity` leaf stores the
unit too, so a margin typed as `1 cm` stays `1 cm`. Its control is a number field with a unit picker beside it, and
picking another unit keeps the amount and changes the number. A bare number stays bare while it is in the base unit.
A condition compares a quantity in the base unit, held to the leaf's bounds, so `1 cm` is above `5 mm`.

| Function | What it does |
|---|---|
| `prefQuantityShown(leaf, held)` | What a control shows, every number in the unit held: `value`, `unit`, `units`, `min`, `max`, `accepts` (`PrefQuantityShown`). |
| `prefQuantityWith(leaf, held, value, unit)` | `held` with its number set to `value` in `unit`, within the leaf's bounds. A number or a unit the leaf cannot hold changes nothing. |
| `prefQuantityHeld(leaf, held)` | What `held` reads as within the bounds: the default where the leaf cannot hold it, and 0 of the base unit where it cannot hold the default. |
| `prefQuantityIn(leaf, held, unit)` | The same amount, measured in `unit`. |

## Groups and sections

The two branch nodes differ in one thing: a **group**'s key is a path segment, and a **section**'s is not. Each holds
its members under its own property (`children`, `members`), so neither is assignable to or walkable as the other.

- **`PrefGroup`** is a preferences schema: what a store keeps, a form draws, and a tool declares its options as.
  `view` > `gridDensity` is the leaf at `view.gridDensity`, and its value nests the same way. Its `children` are
  leaves and groups.
- **`PrefSection`** is a heading over leaves, each addressed by its own key alone: the shape of a node's property
  schema, where a key is the whole dotted node path (`pose.x`), and of the headings inside an `object` leaf. Its
  `members` are leaves and sections.

| Field | On | Meaning |
|---|---|---|
| `name` | both | The heading. Empty means no heading, for a node that only organizes. |
| `description`, `tags`, `icon`, `access` | both | As a leaf's. A search matching a group's tag keeps the whole group. |
| `as` | both | How it is drawn (table below). Unset, a top-level group is a `page`, a group inside one a `section`, and a section a heading over its rows. A section's `as` is `PrefSectionAs`, which has no `page`. |
| `overflow` | both | Drawn `as: 'bar'`: `'scroll'` (default) keeps every cell on the line, `'menu'` opens the cells past its end from a button there. |
| `lead` | both | Drawn `as: 'bar'`: `'label'` starts the line with its name, `'icon'` with its icon. Unset, the first cell. |
| `motif` | both | The motif its frame is drawn in where a form frames it, from an app's `<DefaultMotif named>`. |
| `showIf`, `enableIf` | both | As a leaf's, for everything under it. |
| `resettable` | both | Its heading offers a reset of every leaf under it. Every row offers its own reset regardless. |
| `admits` | group | Read on the root only: selectors a scope may name that are no pref of the schema. |

| `as` | Drawn |
|---|---|
| `page` | An entry in a form's rail and a pane of its own. |
| `tab` | A tab in a strip shared with the `tab` groups beside it. |
| `panel` | A bordered, titled box. |
| `section` | A heading over its rows. |
| `fragment` | Nothing of its own: its rows sit among its neighbors', and it exists to give them one key and one node to move. |
| `bar` | Its prefs on one line in their bar forms. |
| `menu` | A menu wherever one fits: a button opening it on a bar, a submenu in a menu, and a titled box in a panel. |

`prefDrawsAsBox(as)` is true for `panel` and `menu`. `prefGroupIsPage(group)` is whether a top-level group gets a
page of its own: `as` unset or `'page'`.

**Keys.** `prefLeaves` throws for a group key that holds a `.`, is empty, is an integer (object key order could not
place it), or starts with `#` (which marks a section's path), and for a top-level key named `VERSION_RECORD`
(`'$version'`), which is reserved for the schema version stored values were written at.

### Walking a schema

| Function | What it answers |
|---|---|
| `isPrefLeaf(node)`, `isPrefSection(node)` | Which of the three a node is. A leaf has `kind`; a section has `members`. |
| `prefHoldsValue(leaf)` | Whether the leaf has a value to store. |
| `prefLeaves(schema)` | Every leaf of a group schema by dotted path, in schema order. An `object` leaf is one path. |
| `prefSectionLeaves(members)` | Every leaf under a section's `members` or an object's `children`, by its own key. |
| `prefLeafAt(schema, path)` | The leaf whose value lives at `path`; `undefined` for a group, a field inside an `object`, or nothing. |
| `prefValueAt(values, path)` | The value at a dotted path in a value tree; `undefined` where a segment is missing. |
| `nestPrefValues(values)`, `flattenPrefValues(schema, tree)` | Values keyed by dotted path as a nested tree, without changing `values`; and back, as `[path, value]` pairs for each leaf the tree holds. |
| `visiblePrefSubtree(node, showHidden, keepEmpty?)` | The node without `hidden` leaves and fields, groups left empty pruned. `null` when all of it goes. |
| `filterPrefSubtree(node, query, path?, over?)` | The node without leaves that do not answer to a search. A group whose name or tag matches keeps all its leaves; a blank query matches everything. |
| `prefSchemaHolding(schema, path, over?)` | Which of two schemas answers for the value at `path`: `schema` where a leaf of it describes it, else `over`. |

An `object` leaf's fields are read and written through `prefObjectOf(pref, held)` (the object `held` reads as, a
scalar lifted by `fromScalar`), `prefObjectBase(pref, held)` (what a field write starts from: that, else the
default), `prefObjectField(held, key)`, and `prefObjectWithField(pref, held, key, value)`, which returns a new object
and drops the key for `undefined`. A union's through `prefVariantOf(leaf, value)` (`[key, variant]`, or `undefined`
when the tag names none), `prefVariantDefault(leaf, key)`, `prefTaggedAs(leaf, value, key)`, and
`prefTagLeafOf(leaf)`, the `enum` its tag field reads as.

## Paths and value types

Types read from a schema's literal type, so `pref.group`'s `const` children give exact paths.

| Type | What it is |
|---|---|
| `PrefPath<G>` | Every value's dotted path in a group schema. An `object` leaf is one path; a valueless leaf has none. A group whose keys are not literal gives `string`. |
| `PrefAtPath<G, P>` | The leaf at `P`: `unknown` under non-literal keys. |
| `PrefValueOf<L>` | What a leaf holds: `PrefHeldValueOf<L>`, plus `undefined` where `PrefUnsetValueOf<L>` says it can read unset (`clearable`, an enum defaulting to `undefined`, `auto` with no `value`). |
| `PrefValueAt<G, P>` | What the leaf at `P` holds. |
| `PrefValuesOf<G>` | The value tree of a group: each leaf's value at its key, each group's values under its own, no key for a valueless leaf. |
| `PrefGroupPath<G>`, `PrefGroupAt<G, P>` | Every group's dotted path, and the group at one. |
| `PrefFieldsOf<C>` | The fields an object's `children` describe, sections folded in, each optional, dotted keys nested. |

`PrefHeldValueOf` maps a `boolean` or an `enum` with an `encoding` to what its `write` stores; a `number` to
`number`; `string`, `color`, and `field` to `string`; `quantity` to `Quantity`; `paint` to `Paint` or `null`; a kind declared
in `PrefHostKinds` to the type of its interface's `default`, or of the leaf's own where that is `unknown`; an `enum` to the union of its option
values; a `list` to an array of its item's value and a `map` to a record of it; a `union` to one variant's fields
under its tag, where `tag` is a literal (otherwise the type of its default); an `object` to its fields or the scalar
`fromScalar` takes; and any other leaf to the type of its `default`. `PrefPathKey`, `PrefPathJoined`,
`PrefKeyNamed`, `PrefFlatFieldsOf`, `PrefNestedFields`, and `PrefDottedHead` are the parts these are built from.

## Conditions are data

A condition is plain data, so a schema holding one still exports as a literal. Nodes hold them in `showIf` and
`enableIf`, and an action leaf in `activeIf` (`PREF_CONDITION_FIELDS`).

A **test** (`PrefTest`) reads one value at `path`, the full path it is read and written at, a field of an `object` or
`union` included (`'stroke.width'`).

| Field | Holds while the value |
|---|---|
| `is`, `isNot` | Is, or is not, this `PrefConditionValue` (a string, a finite number, a boolean, or `null`, which stands for nothing held). |
| `in` | Is any of these. |
| `above`, `below`, `atLeast`, `atMost` | Is a number past the bound. Each holds only for a number. |
| (none) | Is set: a `boolean` on, a `number` not 0, text or an option not empty, a `paint` not `null`, a `list` with an entry, a `map` with a key, an `object` or `union` with a field. Nothing held is never set. |
| `from` | Not an operator: `'item'` reads `path` from the entry of the nearest list or map the node is drawn in (an empty path is the entry); `'group'` reads it from the group the node is declared in, so a group can be mounted anywhere. A group's own tests read from the group itself. Unset, the schema root. |

Several operators on one test must all hold: `{ path: 'count', atLeast: 1, below: 10 }` is a range. The combinators
are `{ all: [...] }` (empty holds), `{ any: [...] }` (empty does not), and `{ not: c }`; each holds its own key alone.
The value compared is the one the leaf's control shows, decoded through its `encoding`.

| Function | What it does |
|---|---|
| `prefConditionHolds(condition, read)` | Whether it holds, given a `PrefConditionReader` `(path, from?) => value`. A `from: 'group'` test reaching it unresolved warns once per path. |
| `prefIsShown(node, read)`, `prefIsEnabled(node, read)` | The node's own `showIf` or `enableIf`, absent holding. A node answers for itself only. |
| `isPrefCondition(value)` | Whether `value` is well formed all the way down. One that holds itself is not. |
| `prefConditionPaths(condition, from?)` | The paths it reads from the root, or from `from`, once each. |
| `prefConditionReadsItem(condition)` | Whether any test reads the entry. |
| `mapPrefConditionPaths(condition, move)` | Every path put through `move`, for a renamed key. Unchanged parts come back as the same objects. |
| `prefConditionInGroup(condition, group)` | Group-relative tests rewritten as root paths under `group`. |
| `resolvePrefGroupConditions(schema)` | The whole schema so rewritten: the form every reader, status walk, and store check takes. The same object for the same schema, and the schema itself where nothing reads from a group. |

### Status

A node's **status** (`PrefStatus`) is `{ shown, enabled }` with everything above it counted. A group's `enableIf`
does not disable the leaf it reads, or a leaf holding a field it reads: that leaf is the group's switch, and disabled
by its own condition it could never be turned back on.

| Function | What it answers |
|---|---|
| `prefJudge(schema, read, entry?, over?)` | A `PrefConditionJudge` over one set of values: `(condition, field) => boolean`. `entry` (`PrefEntry`: `{ item, value }`) answers tests that read the entry. A surface drawing several values at once writes its own judge. |
| `prefReader(schema, values, over?)` | Reads a path as a form over `schema` shows it: what `values` holds, else the leaf's `auto.value` where it starts auto, its `defaultScope`, or its `default`. |
| `prefShownReader(schema, read, item?, over?)`, `prefDecodedValue(leaf, stored, siblings?)` | A reader handing back values as their controls show them, and one value so decoded. |
| `prefStatusAt(schema, path, holds, options?)` | The status of the node at `path`: a group, a leaf, a field, or an entry. A path past the schema answers for the last node reached. An alias is shown and enabled only while it and its target both are. Options: `aliasOver`, `aliasHolds`. |
| `prefOwnerAt(schema, path, holds, options?)` | The same node as a `PrefOwner`: that status, the node's own conditions, and the status it sits in. What draws the fields of a leaf found by its path hands it to `prefStatusIn`, which keeps a switch among them live. |
| `applyPrefConditions(schema, holds, options?)` | `{ shown, disabled, hidden, active }`: the schema without unshown nodes (`null` when the root is not shown), and the paths of what is disabled, hidden (with `keepHidden`), and active. Options: `keepEmpty`, `keepHidden`, `aliasOver`, `aliasHolds`. |
| `applyPrefEntryConditions(item, path, holds, options?)` | The tests `applyPrefConditions` leaves holding because they read the entry, answered for the entry at `path`, as `PrefEntryApplied`. |
| `prefStatusUnder(above, node, holds)`, `prefStatusIn(owner, path, holds)`, `prefSwitchOf(owner, path)` | One step of the walk: a node's status under `above`, a leaf's status in its `PrefOwner` with the switch spared, and the owner whose switch lies inside a leaf. |

In those path sets, a list's or a map's entry step is `PREF_ENTRY` (`'*'`), as in `'phases.*.hold'`, and a section
is named by `prefSectionPath(at, key)`, as in `'stroke.#edge'`. `ROOT_PREF_STATUS` is the status a root sits in.

## Action leaves

An `action` leaf holds no value. It fires `action`, the key of an action the host registered (its id, or
`id:variant`), which keeps the leaf plain data that survives JSON; or `run(ctx)`, code the schema carries, told the
`path` it sits at. With both, it fires `action`. While a promise from `run` is pending, the button is disabled.

| Field | Default | Meaning |
|---|---|---|
| `label` | The leaf's `name`, else the registered action's label | The button's text. |
| `control` | A button in a row, an icon in a bar | `'button'` or `'icon'`, the icon alone with its label in the tooltip. |
| `grade` | | How serious it is: `'danger'` for one that destroys something. |
| `shortcut` | The registered action's | The keys shown for it. Shown only: binding them is the host's. |
| `activeIf` | The registered action's pressed state; none with only `run` | A condition under which it draws pressed. |

## Scoped prefs

A leaf with `scopes` keeps its value separately per option of a **selector**: an `enum` pref named by full path,
which must be plain (not clearable, no `encoding`, not scoped itself), or a selector the root `admits`, whose option
the app names as it reads and writes. A `PrefScopeSpec` is `{ selector, overrides? }`, outermost first. With
`overrides` the selector is **closed**: only the options listed, by name or as a record of each with the value it
reads before one is written, keep a value of their own, and the rest share one. Without, it is **open**: an option
keeps a value of its own once one is written for it. A read never splits or joins a value; only the declaration and
writes do.

An option that holds no value of its own reads its **parent's**, where it has one, then that one's parent's, and the shared
value last. An enum's options name theirs. An admitted selector's come from the store's `lineage`
([§12.2](02-stores.md#parents)): a `PrefLineage`, of a `PrefParentOf` or `PrefLiveParents` by selector. A `PrefChainOf`
gives an option and its ancestors, nearest first.

The stored value is a `PrefScope`: `{ $by, $in, $else? }`, where `$by` is the selector's path, `$in` holds each
option's own value, and `$else` (`PREF_ELSE`) is the shared one. A value in it may be a scope by a further selector.

| Function or type | What it is |
|---|---|
| `isPrefScope(value)` | Whether `value` is exactly `$by`, `$in`, and optionally `$else`. |
| `prefScopeValue(stored, selection, absent, overridesOf?)` | The one value a `PrefSelection` (selector path to option) names. A selector left out reads the shared value; an option holding nothing reads `absent`. |
| `prefScopeOptionValue(scope, option, absent, overridesOf?)` | What one option of the scope's own selector reads. |
| `prefStoredSelectors(stored)` | Every selector `stored` is split by, outermost first. |
| `prefScopesOf(pref)`, `prefOverridesOf(pref, selector)`, `prefOverrideOptions(overrides)` | A pref's specs, one selector's override list, and the options a list names. |
| `prefScopedDefault(pref)` | What the leaf holds with nothing stored: its `defaultScope`, else one empty scope per selector, nested, so it reads `default`. |
| `PrefWeights`, `PrefWeighted`, `PrefOverrides`, `PrefOverridesLookup` | A weight per option per selector, one weighted alternative, an override list, and a lookup of one per selector. |

## Units

A number leaf's `unit` keeps the stored value canonical (radians, millimeters) while a field shows another unit. A
`PrefLinearUnit` is data: `stored = display * scale + offset`, so `{ suffix: '°', scale: Math.PI / 180 }` shows
degrees over radians. It survives JSON and is edited like any other attribute. A `PrefFunctionUnit` is code
(`toDisplay`, `fromDisplay`, and optionally `format`) for a conversion that is not linear, and cannot be written out.

| Field | On | Meaning |
|---|---|---|
| `suffix` | both | The unit after the input, as the unit catalog writes it: `'deg'` shows `°`. |
| `compact` | both | Show the unit's compact form, where it has one. |
| `accepts` | both | Suffixes a person may type, each mapped to the `UnitEntry` that turns a number in it into a display number. |
| `scale` | linear | Stored units per display unit. Never 0. |
| `offset` | linear | The stored value a display of 0 stands for. Default 0. |
| `places` | linear | Places the shown value is rounded and padded to, 0 to 100. Unset, unrounded, formatted to two places with trailing zeros trimmed. Typed text is stored unrounded either way, without binary dust. |

| Function | What it does |
|---|---|
| `prefUnit(system, display, opts?)` | A linear unit from a quantity `UnitSystem`: stored in the system's base, shown in `display`, every unit of the system accepted. `opts`: `places`, `suffix` (default the unit's name, accepted as the display unit), `compact`. Throws for a unit the system lacks. |
| `resolvePrefUnit(unit)` | Either form as a `ResolvedPrefUnit`: `toDisplay`, `fromDisplay`, `toDisplayExact`, `format`, and `display` and `places` where the unit fixes them. |
| `isPrefLinearUnit(unit)` | Whether it is the data form. |
| `prefUnitAccepts(unit)` | Its `accepts` table with `suffix` added as the display unit itself. |
| `PX_UNIT` | `{ scale: 1, suffix: 'px' }`: a length measured on screen rather than in world units. |

## Repair

`repairPrefValue(leaf, stored, validators?)` is what a stored value reads as for its leaf. It never writes back, so a
schema rolled back finds the original still stored. A value that does not fit reads as the leaf's `default`.

- **Clearable** leaves read nothing held, `null` included, as `undefined`.
- **`number`**: the strings `'Infinity'` and `'-Infinity'` read as infinities; a non-number or NaN is the default;
  an infinity an `endless` end allows stays; anything else is clamped, and a non-finite result is the default.
- **`boolean`**, **`string`**, **`field`**: the right type, or the default. A string is cut to `maxLength`. A
  `boolean` with an `encoding` reads as stored.
- **`color`**: a string that parses as a color. **`paint`**: `null` or a `Paint`. **`quantity`**: a number, alone or
  with a unit its `units` can read, held to `min` and `max` in its own unit.
- **`enum`**: one of its option values. One with an `encoding`, or with no options array, reads as stored.
- **`object`**: each field it holds reads as its own leaf would; an omitted field stays omitted; fields no leaf
  describes pass through. A scalar is lifted by `fromScalar`, kept as stored while its lift reads unchanged.
- **`union`**: the tagged variant's fields repaired under the tag they were stored with; an unknown tag is the default.
- **`list`**, **`map`**: each entry reads as `item` would, so one bad entry costs only itself; a list is first held to
  `minItems` and `maxItems`. One with no `item` reads as stored.
- **A registered kind** reads what its `check` answers.
- **Any other kind** reads as stored, unless `validators` has a `PrefValidator` for its kind:
  `(stored, leaf) => value`, where `undefined` or a throw means the default. A validator overrides the built-in rule
  for its kind too.

## Params

A `ParamSpec` is a lighter format for a library's tunables: plain JSON, with no functions and nothing that must be
installed to read it. labkit's `f.params` compiles one into a config schema.

| Kind | Type | Default when unset | Own fields |
|---|---|---|---|
| `number` | `ParamNumber` | `min`, else 0 | `min`, `max`, `step`, `suffix` |
| `boolean` | `ParamBoolean` | `false` | |
| `enum` | `ParamEnum` | The first option | `options`: bare values or `{ value, label }` (`ParamEnumOption`) |
| `color` | `ParamColor` | `'#000000'` | `alpha` |

Every param also takes `label`, `description`, and `auto: { on? }` (`ParamBase`). A `ParamGroup` is
`{ kind: 'group', label?, description?, params }`, its params read at `group.key`; a `ParamShape` maps keys to
`ParamEntry`s, and `ParamValues<S>` is the value tree a shape holds.

- **`paramDefault(spec)`** is a param's default. It throws for an enum with no options, an enum default that is not
  an option, and an unknown kind.
- **`paramDefaults(shape, defaults?)`** is every starting value, nested as the groups are. A value in `defaults`
  stands in for a param's own default. It throws when `defaults` is not an object, a group's default is not one, a
  value has the wrong type, or an enum value is not an option.

`PresetDescription` is also exported here: one feature preset as data (`id`, `label`, `package`, `atom`, `actions`,
`tools`, `includes`), which core's `describePresets` makes ([§5.14](../05-input/14-presets.md)).

## Read from

`packages/prefs/prefs-schema/package.json`, `README.md`, and all of its `src`; and of `packages/prefs/prefs-kernel/src`,
`index.ts`, `internal.ts`, `kinds.ts`, `build.ts`, `schema.ts`, `number.ts`, `object.ts`, `list.ts`, `map.ts`,
`union.ts`, `alias.ts`, `label.ts`, `action.ts`, `presets.ts`, `bounds.ts`, `leafValue.ts`, `groups.ts`, `paths.ts`,
`condition.ts`, `groupConditions.ts`, `shown.ts`, `scope.ts`, `scopeSpec.ts`, `unit.ts`, `repair.ts`, and `params.ts`
in full; the exported signatures and doc comments of `helpers.ts`, `holding.ts`, `judge.ts`, `status.ts`, and
`statusAt.ts` (2026-12-13; quantities, registered kinds, and the kernel 2026-12-24).

Not yet covered here, and still to be read from the source: how `applyPrefConditions` marks a union's fields inside a
list's item (`leafWalk` in `status.ts`), how `prefReader` resolves a split value's selectors (`readerOf` in
`judge.ts`), and how `weighScope` folds weighted alternatives, which `./internal` exports for the store.
