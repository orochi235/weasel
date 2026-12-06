---
'@weasel-js/text': patch
---

`styleAtRange` reads a selection in an unfilled node as unfilled, not mixed, when some of its runs set `fill: null` and the rest inherit.

<!-- entry: fix -->
