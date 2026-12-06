---
'@weasel-js/ui': patch
---

Recent-colors stores sharing one storage and key, such as two default `RecentColorsProvider`s, no longer drop each other's colors. Each records onto what is stored, and the others follow its writes.

<!-- entry: fix -->
