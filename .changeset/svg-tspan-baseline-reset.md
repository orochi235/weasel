---
'@weasel-js/svg': patch
---

`parseSvg` adds a nested `<tspan>`'s baseline shift to the shifts of the tspans around it, as a browser draws it: a `sub` inside a `super` sits back near the baseline, and a `baseline` (or `0`) inside a `super` stays raised at full size, where the inner shift used to replace the outer one.

<!-- entry: fix visual -->
