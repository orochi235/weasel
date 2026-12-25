---
"@weasel-js/path-tools": patch
---

Set Spine and Set Path are disabled for a path with no length to lay along, such as `M 10 10 L 10 10`, rather than leaving the effect blank.

<!-- entry: fix -->
