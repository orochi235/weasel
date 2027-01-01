---
'@weasel-js/prefs-kernel': major
'@weasel-js/prefs-schema': major
'@weasel-js/prefs': major
'@weasel-js/prefs-editor': major
'@weasel-js/labkit': major
'@weasel-js/core': major
---

A preference leaf of an undeclared kind, or a built-in one missing a field it needs, is a type error

An app declares each kind of its own in `PrefHostKinds`, and lists `@weasel-js/prefs-kernel` as a dependency:

```ts
const size: PrefLeaf = { kind: 'dial', name: 'Size', description: '', default: 1 };     // before

declare module '@weasel-js/prefs-kernel' {                                              // after
  interface PrefHostKinds { dial: PrefValueBase<'dial', number> }
}
const size: PrefLeaf = { kind: 'dial', name: 'Size', description: '', default: 1 };
```

- `PrefCustom` is gone: use the kind's own interface, or `PrefValueBase<'dial', number>`.
- `registerPrefKind` takes a declared kind only.
- labkit's `f.custom(kind, default)` takes a declared kind, whose declaration types the value, so `f.custom<T>` has no type argument. A config rule's `kind` is a declared one too. `PrefCurve` is the leaf `f.curve` makes.
- `font-family` and `font-weight` are declared, as `PrefFontFamily` and `PrefFontWeight`, and so are the `tool` and `atom` leaves of a bundle tree.
- The `auto` value of a `boolean`, `enum`, or `number` leaf is `unknown`: one with an `encoding` gives it in the stored form.
- `PrefGroup` and `PrefSection` refuse a `kind`. Tell a leaf from a group with `isPrefLeaf(node)`, since `'kind' in node` no longer narrows.
- The schema editor's own attribute kinds are prefixed, so an app can have an `icon`, `unit`, `pair`, or `condition` kind: `CONDITION_KIND` is `'schema-condition'`.
- A schema read from data is cast, and `prefLeafLacks` names a field a leaf is missing.

<!-- entry: breaking api fix -->
