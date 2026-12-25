---
'@weasel-js/core': patch
---

A `requires` range with a malformed prerelease or build tail, such as `^1.2.3-rc..1`, is reported as `invalid-range`

<!-- entry: fix -->
