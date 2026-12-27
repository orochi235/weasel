---
"@weasel-js/renderer": patch
---

Text filled or stroked in a bounds paint whose kind is still loading places the paint on its box once the kind lands.

A run list put in place of a command's own keeps its own paints, where a font landing could overwrite them or throw.

<!-- entry: fix visual -->
