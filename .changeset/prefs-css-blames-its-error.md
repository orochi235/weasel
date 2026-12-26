---
'@weasel-js/prefs': patch
---

When a schema cannot be evaluated, `weaselPrefsCss` names the module that threw the error, not one whose error the schema caught.

<!-- entry: fix -->
