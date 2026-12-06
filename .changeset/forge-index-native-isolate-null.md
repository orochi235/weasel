---
'@weasel-js/forge': patch
---

The story index reads a native story's `isolate: null` as not set, so the meta's reason applies, as it does when the story loads, rather than refusing the file.

<!-- entry: fix -->
