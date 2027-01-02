# @weasel-js/prefs-kernel

A preferences schema that depends on nothing: the `pref` builders, the plain leaf kinds (numbers, strings, booleans,
enums, objects, lists, maps, unions), groups and sections, units, conditions and the status they give a leaf, scoped
values, and repairing a stored value against a leaf. No store, no storage, no React, no DOM.

Part of [weasel](https://github.com/orochi235/weasel), whose own schemas are written with
[`@weasel-js/prefs-schema`](../prefs-schema/README.md): this package with colors, paints, quantities, and icons added.
In a weasel app, import from there. Use this one to put a schema under something that is not weasel.

```sh
npm install @weasel-js/prefs-kernel
```

```ts
import { pref, repairPrefValue } from '@weasel-js/prefs-kernel';

const size = pref.number('Size', 4, { min: 0, max: 10 });
repairPrefValue(size, 12); // 10
```

## Adding a kind

A kind is declared twice: its leaf interface, for types, and what it says about itself, for everything that reads a
schema.

```ts
import { registerPrefKind, type PrefValueBase } from '@weasel-js/prefs-kernel';

export type PrefDate = PrefValueBase<'date', string>;

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { date: PrefDate }
}

registerPrefKind('date', {
  check: (stored) => (typeof stored === 'string' && !Number.isNaN(Date.parse(stored)) ? stored : undefined),
  scalar: (held) => Date.parse(held as string),
  compares: 'number',
});
```

`check` answers what a stored value reads as, `scalar` what a condition compares (so `above` and `below` work on a
date), and the other fields of `PrefKindDef` what a form and a path into the value need to know. A kind nothing
registered still works as an app-defined one: its value is taken as stored.

`PrefHostTypes` names the types of the fields a schema carries and this package never reads: `icon`, `ramp`,
`display`, and `infinity`.

- `@weasel-js/prefs-kernel/internal` — not public API. The helpers a store and a layer adding kinds are built on; it
  changes without notice.
