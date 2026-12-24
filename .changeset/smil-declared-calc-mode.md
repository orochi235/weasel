---
"@weasel-js/svg": patch
---

An imported SMIL animation reads `keyTimes` and `keySplines` by the `calcMode` it declares. A paced one ignores `keyTimes` even with a single value, and a spline one with no `keySplines` is left out with a warning.

<!-- entry: fix -->
