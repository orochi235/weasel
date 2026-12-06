---
'@weasel-js/prefs': patch
---

`aggregateAttributes` reads a dotted field of an object attribute (`'nib.angle'`) as a nested field, so several nodes holding the same value there show it, and differing values show as mixed.

<!-- entry: fix -->
