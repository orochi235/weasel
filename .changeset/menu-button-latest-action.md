---
"@weasel-js/ui": patch
---

A `MenuButton` row chosen after its props changed runs the current `onAction`, so a `ListEditor` add menu adds to the list as it stands and declines once the list is full.

<!-- entry: fix -->
