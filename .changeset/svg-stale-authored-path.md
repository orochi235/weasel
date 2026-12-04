---
'@weasel-js/svg': patch
---

A shaft exported with its path as authored (`wzl:d`) now also carries a `wzl:cut` stamp of the `d` it wrote, and import takes `wzl:d` only while `d` still matches, so another editor's change to `d` is no longer lost.

<!-- entry: fix -->
