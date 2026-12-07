---
'@weasel-js/text': patch
---

`textToPathsByPaint` and `textClusters` give a decoration rule its run's fill alone, as the renderer draws it, so a stroked run's underline exports without the stroke and an unfilled run's exports none.

`TextClusterRule.stroke` is deprecated and never set.

<!-- entry: fix visual deprecates -->
