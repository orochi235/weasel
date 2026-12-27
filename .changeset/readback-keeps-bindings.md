---
"@weasel-js/renderer": patch
---

Reading pixels or pick ids back from a WebGL renderer leaves the framebuffers another user of the context has bound as they were.

<!-- entry: fix -->
