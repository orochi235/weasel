---
'@weasel-js/ui': patch
---

`inferTokenType` reads shadows in any CSS length unit and case, such as `0 1lh 2lh #000`, and no longer takes unitless `1 2 red` for one.

<!-- entry: fix -->
