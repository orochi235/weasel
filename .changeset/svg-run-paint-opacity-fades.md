---
'@weasel-js/svg': patch
---

An animated `fill-opacity` or `stroke-opacity` fades only the paints that take it: a tspan stating its own keeps it, one inheriting it is faded once, and a pattern's picture keeps its own opacity.

`SvgTextNode.runsAnimatedFrom` and `DraftFade.runs` say, beside each run, which animated paint opacity reaches the paints it holds.

<!-- entry: fix api visual -->
