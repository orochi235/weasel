---
"@weasel-js/diagram": patch
---

Double-clicking a connector never opens a text edit on another connector whose id is `<edge>/label`.

A connector's label is found by being a label on that connector, whatever its id. A new one takes the id `<edge>/label` where that is free, else a generated one.

<!-- entry: fix -->
