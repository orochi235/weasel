---
'@weasel-js/ui': patch
---

A `PropertyField` slider handed a `readout` that draws nothing, such as `auto && 'auto'` while `auto` is false, keeps its editable readout rather than showing none.

<!-- entry: fix -->
