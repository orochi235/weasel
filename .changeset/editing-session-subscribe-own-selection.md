---
"@weasel-js/core": patch
---

An editing session's subscribers no longer hear the scene's own selection change; they hear document edits and the session's own selection, as its `getVersion` counts them.

<!-- entry: fix -->
