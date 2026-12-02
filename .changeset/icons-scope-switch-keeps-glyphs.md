---
'@weasel-js/icons': patch
---

An `IconRegistryScope`, or a nested `WeaselProvider`, that starts holding its own `icons` keeps drawing its parent's glyphs until its own are registered, rather than drawing none for a render.

<!-- entry: fix visual -->
