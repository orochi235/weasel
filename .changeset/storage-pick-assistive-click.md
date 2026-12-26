---
'@weasel-js/storage': patch
---

In a browser that never reports a canceled file picker, `pickFile` opens again on a click from assistive technology.

<!-- entry: fix -->
