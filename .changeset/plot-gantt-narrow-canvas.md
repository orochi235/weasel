---
'@weasel-js/plot': patch
---

Keep a gantt's plot area at least 1 wide on a canvas narrower than its padding

`compileGantt` answered a `layout.plot` with a negative width when the canvas was narrower than the chart's padding and
the time axis had no tick to label, so every bar stood outside it. The width is now at least 1, as it already was with
ticks.

<!-- entry: rank=5 fix visual -->
