---
'@weasel-js/ui': patch
---

`inferTokenType` reads a shadow written in any CSS length unit, in any case, such as `0 1lh 2lh #000` or `0 1PX 2PX #000`, and no longer takes bare nonzero numbers such as `1 2 red` for one.

<!-- entry: fix -->
