---
'@weasel-js/ui': patch
---

`ReorderHandle` advertises Alt+Up and Alt+Down to assistive technology only when it is enabled and something moves the item on them: its `onNudge`, or an ancestor the new `ancestorNudges` prop declares.

<!-- entry: fix api -->
