---
'@weasel-js/ui': minor
---

`ReorderHandle` advertises Alt+Up and Alt+Down only when it is enabled and something moves the item on them

That is its `onNudge`, or an ancestor the new `ancestorNudges` prop declares; `ListEditor` and `EffectList` pass it for the rows that take the keys.

<!-- entry: fix api -->
