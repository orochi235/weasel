---
"@weasel-js/labkit": patch
---

`resolveConfigSchema` hands back every condition read from the root, so a test a rule or a prefs schema wrote from its group (`from: 'group'`) reads the same wherever the resolved schema is judged.

<!-- entry: fix -->
