---
'@weasel-js/routing': patch
---

`toolOptionsPrefs` throws for a shared object option whose tools declare a field named like a presentation key (`name`, `description`, `icon`, and the like) differently, rather than keeping the first tool's field.

<!-- entry: fix -->
