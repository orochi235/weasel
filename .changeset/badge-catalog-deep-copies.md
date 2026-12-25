---
'@weasel-js/ui': patch
---

The badge catalog's defaults and `badgeShapeComposition` return copies all the way down, so editing a returned polygon vertex no longer changes later badges.

<!-- entry: fix -->
