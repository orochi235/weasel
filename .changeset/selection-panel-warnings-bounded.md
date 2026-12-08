---
'@weasel-js/ui-canvas': patch
---

`SelectionPanel`'s development warnings about unsavable schema fields remember only the latest paths they warned of, so a long session of generated schemas no longer grows them without end.

<!-- entry: fix perf -->
