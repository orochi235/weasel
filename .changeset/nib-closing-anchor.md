---
'@weasel-js/stroke': patch
---

A nib-drawn closed path cut open by a trim ends its closing edge on the last anchor, so vertex colors there read that anchor rather than the first.

<!-- entry: fix visual -->
