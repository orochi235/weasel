---
"@weasel-js/diagram": patch
---

Moving, reconnecting, or inserting a sequence step changes nothing where it would name a participant above its `create`. This holds for `moveStep`, `reconnectMessage`, `insertStep`, `insertMessage`, and `insertNote`, as it did for `insertMark`.

<!-- entry: fix -->
