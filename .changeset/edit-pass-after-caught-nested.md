---
"@weasel-js/core": patch
---

A scene edit pass that catches a failed nested op batch and then writes again passes that write, and not the rolled-back one, to the passes after it.

<!-- entry: fix -->
