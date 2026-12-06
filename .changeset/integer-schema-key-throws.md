---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
---

A prefs schema with an integer key (`'1'`, `'12'`) is refused when its leaves are walked. An object lists such keys first and in numeric order, so no schema order could place them.

<!-- entry: fix -->
