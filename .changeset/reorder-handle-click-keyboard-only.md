---
'@weasel-js/ui': patch
---

A `ReorderHandle` calls `onClick` only for a press from the keyboard or assistive technology, so a pointer click that its drag's `onPress` already handles no longer runs twice.

<!-- entry: fix -->
