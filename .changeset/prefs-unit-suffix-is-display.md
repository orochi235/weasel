---
'@weasel-js/prefs-schema': patch
---

A unit field reads a value typed with its own suffix in the unit it shows, even where `prefUnit`'s system or the unit's `accepts` gives that suffix another scale, so a shown value reads back unchanged.

<!-- entry: fix -->
