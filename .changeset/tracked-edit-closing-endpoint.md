---
'@weasel-js/geom': patch
---

An anchor edit on a closed curve keeps the value a per-anchor array holds for its closing curve's endpoint, rather than giving it the value of the first anchor it lands on.

<!-- entry: fix -->
