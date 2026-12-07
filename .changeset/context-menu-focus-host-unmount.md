---
'@weasel-js/ui': patch
---

Unmounting `ContextMenuHost` while its menu is open gives focus back to what had it before the menu opened, rather than leaving it on the page.

<!-- entry: fix -->
