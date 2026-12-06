---
"@weasel-js/ui": patch
---

A `MenuButton` row chosen after its props changed runs the current `onAction`, so a `ListEditor` add menu sees the list as it stands.

<!-- entry: fix -->
