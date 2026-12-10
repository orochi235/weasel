---
'@weasel-js/gestures': minor
'@weasel-js/ui': minor
---

A `KeySequence` treats a relabeled modifier, such as `labels: { shift: 'Maj' }`, as a modifier: it draws it with the other modifiers, first and with no separator between them.

Every `KeyLegend` the legend helpers make for a modifier carries `modifier: true`, and `KeyCap` takes a `modifier` prop. A legend built by hand without it is still read from its label.

<!-- entry: fix api -->
