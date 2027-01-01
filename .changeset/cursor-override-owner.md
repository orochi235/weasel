---
"@weasel-js/cursor": minor
"@weasel-js/routing": patch
---

Surfaces can share a cursor sink without one hover channel erasing another channel’s override.

Pass an optional owner object as the second argument to `CursorSink.setOverride` to manage an independent override. Calls without an owner share the anonymous entry, and the most recently written entry shows.

<!-- entry: rank=10 fix api -->
