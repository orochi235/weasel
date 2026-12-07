---
'@weasel-js/pdf': patch
---

Gradient-filled text exports every glyph whole, including a swash reaching more than an em past its slot, rather than cutting it off.

<!-- entry: fix visual -->
