---
'@weasel-js/hud': patch
---

HUD buttons, lists, and window titles cut an overflowing label with an ellipsis on a runtime without `Intl.Segmenter`, rather than throwing.

<!-- entry: fix -->
