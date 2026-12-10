---
'@weasel-js/forge': patch
---

forge no longer finds its `meta` or `story` through a barrel whose `export *` reaches a module where that name is ambiguous.

<!-- entry: fix -->
