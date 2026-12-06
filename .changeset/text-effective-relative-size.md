---
'@weasel-js/text': patch
---

`effectiveRangeStyle` and `styleAtRange` report the size text set by `fontScale` or a script renders at, not the node's unscaled size.

<!-- entry: fix -->
