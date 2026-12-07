---
'@weasel-js/path-tools': patch
---

Bridge Anchors is unavailable with a tension above 0 on a spiro, or any node drawn through a path representation, since the representation keeps none of the handles the tension sets.

At a tension of 0 it still joins the two ends with a straight segment.

<!-- entry: fix behavior -->
