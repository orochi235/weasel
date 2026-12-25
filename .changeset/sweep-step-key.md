---
'@weasel-js/ui-input': minor
'@weasel-js/ui': minor
---

A `Sweep` can name each step's identity with `key`, so a `Sequence` keeps object steps that share a label apart

`valuesSweep(list, label, key)` takes it as a third argument and `sweepUntil` passes it through. Without one, object steps are keyed by their label as before, so two that share a label trade their cells' state when one is removed.

<!-- entry: fix api -->
