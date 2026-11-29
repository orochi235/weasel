---
'@weasel-js/forge': patch
---

`useTimeline().seek` keeps a looping clock in the pass it stands in, as the transport's scrub bar does, where it went back to the first pass.

<!-- entry: fix -->
