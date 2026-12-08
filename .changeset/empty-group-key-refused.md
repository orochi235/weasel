---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
---

A prefs schema with an empty key among a group's children throws when its leaves are listed, as opening a store does, since a leaf under that key would share its path with one beside the group.

<!-- entry: fix -->
