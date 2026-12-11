---
'@weasel-js/text': patch
---

`renderLabel` restores the canvas state even when its `renderText` callback throws, so later drawing keeps its own font, alignment, and fill.

<!-- entry: fix -->
