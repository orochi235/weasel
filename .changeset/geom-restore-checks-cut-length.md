---
'@weasel-js/geom': patch
---

Restoring corners after a boolean, trim, or cut checks a straight edge along its length against the corner it would fold into, so a bevel whose ends match a round corner's stays a bevel.

<!-- entry: fix -->
