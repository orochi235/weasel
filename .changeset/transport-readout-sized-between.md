---
'@weasel-js/ui': patch
---

`Transport`'s time readout reserves room for its readings between the ends too, and never narrows while mounted, so a `formatTime` that is widest mid-timeline keeps the row from changing width as it plays.

<!-- entry: fix -->
