---
'@weasel-js/svg': patch
---

A skewed or unevenly scaled path whose stroke is written as an outline, such as an inner-aligned one, reads back as one path, not a group holding it.

A skewed group with a background and an inside border therefore reads back as one group with both, rather than gaining a separate background.

<!-- entry: fix -->
