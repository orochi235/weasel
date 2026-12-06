---
'@weasel-js/ui': patch
---

Two recent-colors stores on one storage and key, such as two default `RecentColorsProvider`s on a page, keep each other's colors: each records onto what is stored, and the other follows its writes.

<!-- entry: fix -->
