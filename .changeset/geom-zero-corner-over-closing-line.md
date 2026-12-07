---
'@weasel-js/geom': patch
---

A corner stored with no radius on a subpath's first anchor keeps it sharp even when the line closing the subpath back onto it carries a rounded corner.

<!-- entry: fix visual -->
