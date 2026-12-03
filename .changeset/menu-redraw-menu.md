---
'@weasel-js/menu': patch
---

A menu controller's new `setEntries` redraws the open menu with new entries, keeping the highlight and open submenus on rows that still exist and falling back to the parent row where one is gone.

<!-- entry: fix -->
