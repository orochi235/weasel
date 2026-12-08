---
'@weasel-js/prefs': patch
'@weasel-js/prefs-editor': patch
---

The schema editor makes a key from a name written in a non-Latin script, such as `颜色` or `Цвет линии` (`цветЛинии`), and accepts a key typed in any script that JavaScript takes as an identifier.

<!-- entry: fix behavior -->
