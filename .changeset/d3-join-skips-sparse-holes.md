---
'@weasel-js/d3': patch
---

`d3Bind`'s join skips a hole in sparse data, so its selection holds only the data present and a transition over it ends.

<!-- entry: fix -->
