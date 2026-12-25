---
'@weasel-js/clock': patch
---

`ClockHandle.declare` and `override` store what they take before notifying, so a subscriber that resets, declares or overrides sees the new declaration and keeps its own change.

<!-- entry: fix -->
