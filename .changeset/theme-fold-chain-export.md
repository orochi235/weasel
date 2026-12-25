---
'@weasel-js/theme': minor
---

`@weasel-js/theme/engine` exports `foldChain` and `stepKey`, so an editor can tell an inherited ramp or scale step a child's entry replaced from one the ramp still makes.

`foldChain(def, lookup)` answers `mergeChain`'s definition with `replaced`, each layer's replaced steps as `stepKey(entry, step)`.

<!-- entry: api -->
