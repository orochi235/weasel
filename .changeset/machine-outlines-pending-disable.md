---
"@weasel-js/font": patch
---

`disableMachineFontOutlines` also switches off an `enableMachineFontOutlines` call still waiting on permission, which keeps no outlines when it resolves.

<!-- entry: fix -->
