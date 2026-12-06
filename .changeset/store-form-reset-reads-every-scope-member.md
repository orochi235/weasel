---
'@weasel-js/prefs': minor
'@weasel-js/ui': minor
---

A prefs form bound to a store offers a reset for a scoped value whenever the store holds anything a reset would change, including an override in a mode not shown and a value pinned where `defaultScope` gives another.

The store answers it through the new `store.isAtReset(path?)`, which `usePrefsState`'s `form` hands `PrefsForm` as its new `isAtReset` prop; a values source takes the same as `ValuesSourceOptions.isAtReset`, and `PrefsSource` has an optional `isAtReset(path)`.

<!-- entry: fix api -->
