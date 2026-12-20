---
'@weasel-js/renderer': patch
---

An isolated group's children pick as they would if the group were not isolated.

`renderIds` tested each child against `minAlpha` before the group's alpha and color matrix applied, so a faint child the
group's matrix makes visible lost its pixels to the group's id. Each child is now tested at the alpha it lands at,
through nested isolated groups too.

<!-- entry: fix -->
