---
'@weasel-js/geom': major
---

Solving constraints read through a view that flattens an axis no longer writes NaN into an anchor

A held on-path anchor keeps its coordinate along the flattened axis, and so does a segment the solve turns.

<!-- entry: fix -->
