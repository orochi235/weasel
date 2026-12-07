---
'@weasel-js/routing': patch
---

A shared enum option is clearable, with no default, in `toolOptionsPrefs` when any tool sharing it declares it clearable, so clearing it in that tool stays cleared.

<!-- entry: fix -->
