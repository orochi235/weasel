---
'@weasel-js/ui': major
---

`ReorderHandle` advertises Alt+Up and Alt+Down only when it is enabled and something moves the item on them

That is its `onNudge`, or an ancestor the new `ancestorNudges` prop declares; `ListEditor` and `EffectList` pass it for the rows that take the keys.

Breaking where an ancestor moves the item on Alt+Up/Down and nothing tells the handle: such a handle used to advertise the keys and now advertises none. Pass `ancestorNudges` naming them on its rows.

<!-- entry: breaking fix api -->
