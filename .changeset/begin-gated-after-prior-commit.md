---
'@weasel-js/routing': minor
---

A second `begin` of an ongoing action is asked whether the action is available after its first handle commits, and returns `null` when that commit leaves it unavailable. `Dispatcher.beginUiOngoing` takes an optional `admit` callback, asked at that point.

<!-- entry: fix api -->
