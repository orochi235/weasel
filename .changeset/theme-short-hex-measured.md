---
'@weasel-js/theme': patch
---

Theme contrast rules, checks, ramp anchors, and the `surface` gate accept `#rgb` and `#rrggbbaa` colors, not only `#rrggbb`.

A translucent hex is still refused there, since its contrast depends on what lies under it.

<!-- entry: fix -->
