---
"@weasel-js/ui": patch
---

A `FunctionLayer` with `constrain: 'function'` and an `xClamp` reaching past the plot no longer adds a point outside the plot by a click beside an anchor at the plot's edge, where a drag would clamp it back onto that anchor's x.

<!-- entry: fix -->
