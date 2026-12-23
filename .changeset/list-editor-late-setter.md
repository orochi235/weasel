---
"@weasel-js/ui": patch
---

The setter `ListEditor` gives `renderEntry` writes to its own entry in the current list, or does nothing once that entry is gone.

<!-- entry: fix -->
