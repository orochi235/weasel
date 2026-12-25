---
"@weasel-js/plot": patch
---

Setting an xychart's X range or a radar's center or rim to the value of its other end now throws a RangeError, as the Y bounds already did.

A chart that arrives with equal ends still draws: an xychart's range axis spans a unit from that value, and a radar keeps its rim and puts its center a unit inside. A range axis made from a chart with no rows runs from 0 to 1.

<!-- entry: fix behavior -->
