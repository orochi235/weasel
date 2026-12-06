---
'@weasel-js/ui': patch
---

A `Sequence` cell keeps its state when only the sweep's labels change, such as a formatter switching units: cells are keyed by their step's value where it is a number, string, or other primitive.

<!-- entry: fix -->
