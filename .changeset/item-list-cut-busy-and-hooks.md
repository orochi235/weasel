---
'@weasel-js/ui': minor
'@weasel-js/theme': minor
---

Adds API: `ItemList`'s `cutBusy`, a `Spinner` component, and override hooks for a cut's color, thickness and weight.

`cutBusy(group)` marks the cut above a group as waiting on a change: a spinner beside its label, and `aria-busy`. `Spinner` is the turning arc a loading `Button` shows. The hooks are `--wzl-cut-color` (line and label), `--wzl-cut-thickness` (line) and `--wzl-cut-weight` (label).

<!-- entry: new api -->
