---
'@weasel-js/ui': minor
---

A slider `PropertyField` takes `valueRange`, the values it may hold, so a value typed past its track is kept rather than pulled back to `min` or `max`.

`min` and `max` still lay out the track; with `valueRange` given, a typed or stepped value is held to it instead, and an absent end holds none back. Without it, nothing changes.

<!-- entry: api new -->
