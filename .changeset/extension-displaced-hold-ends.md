---
'@weasel-js/registry': patch
---

A child extension registry's registration ends when its parent replaces the value, even if a listener puts it back or drops the id.

<!-- entry: fix -->
