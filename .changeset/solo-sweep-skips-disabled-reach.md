---
'@weasel-js/ui-input': patch
---

An Alt-sweep does not keep a segment it crossed while that segment was disabled, so enabling it later in the sweep leaves it off.

<!-- entry: fix -->
