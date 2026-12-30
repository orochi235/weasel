---
'@weasel-js/prefs': minor
---

A prefs store says where a value comes from, and puts one option of a scoped pref back.

`store.origin(path, { at })` names the option that supplied the value, `store.overrides(path, selector)` the options that hold their own, and `store.resetReading` what a reset would leave. `reset` and `isAtReset` take `at`; `set` and `reset` take `cascade`, for every option below the one named, or a list of the selectors to cascade along.

<!-- entry: rank=60 new api -->
