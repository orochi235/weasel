---
'@weasel-js/routing': minor
---

`ActionsScope`, `DepRegistryScope`, `ActiveToolScope`, `SelectionScope`, and `PointerScope` join the scope above or, with `isolate`, start one

Each hands down the state already in scope, or its own with `isolate` or where there is none. Switching between the two keeps its children mounted.

<!-- entry: api -->
