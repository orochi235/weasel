---
'@weasel-js/ui': patch
---

CommandPalette's highlight now stays on the entry it was on when the registry's list is read again, or returns to the first enabled entry once that entry is gone, so Enter never runs an entry the user did not highlight.

<!-- entry: fix -->
