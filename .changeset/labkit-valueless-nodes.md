---
'@weasel-js/labkit': major
---

A schema's inferred config has no key for an action, alias, label or separator, and those nodes no longer offer `.auto`, `.initial`, `.quote` or `.per`.

The type now matches what `defaults()` returns, so a path to such a node is no longer a `ConfigPath`. They extend the new `ValuelessNode`, which shares the row modifiers (`label`, `section`, `showIf` and the rest) with `BaseNode` through `RowNode`; code that named one of them as a `BaseNode` names it as a `RowNode`.

<!-- entry: breaking fix api -->
