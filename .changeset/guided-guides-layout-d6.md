---
"@weasel-js/guides": patch
---

`nearestWithin` reads its `tolerance` once, when the policy is made, so changing the options object afterward no longer gives it two different reaches.

<!-- entry: fix -->
