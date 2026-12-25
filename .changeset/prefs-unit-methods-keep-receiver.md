---
'@weasel-js/prefs-kernel': major
---

A function unit written as an object literal can read `this` in `toDisplay`, `fromDisplay`, and `format`, however the resolved unit's functions are called.

They are bound to the unit as declared, so `resolvePrefUnit(unit).toDisplay` is no longer the same function object as `unit.toDisplay`.

<!-- entry: fix -->
