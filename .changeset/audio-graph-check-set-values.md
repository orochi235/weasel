---
'@weasel-js/audio': patch
---

An audio graph's `check` and `apply` now refuse a `set` patch whose value or ramp is not finite before changing anything, instead of `check` passing and `apply` throwing partway.

<!-- entry: fix -->
