---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
---

A store reads a setting's override lists from its declaration each time, so a scope given `overrides` after the setting was first read is closed in every store opened after.

<!-- entry: fix -->
