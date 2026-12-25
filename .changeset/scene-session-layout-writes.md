---
"@weasel-js/core": patch
---

An arranged pose written through an adapter over an editing session is reported to `onPoseWrite` as a layout write, and a read-only session still refuses it.

<!-- entry: fix -->
