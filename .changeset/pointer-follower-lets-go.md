---
'@weasel-js/editing': patch
---

`createPointerFollower`'s `follow` stops following its store when handed no pointer, so a tool whose deps lose the `pointer` dep no longer trails the old one.

<!-- entry: fix -->
