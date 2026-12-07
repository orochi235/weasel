---
'@weasel-js/prefs': minor
'@weasel-js/prefs-editor': patch
---

Dropping an unplaced setting whose dotted key would hold its value inside another setting's gives it a free key, rather than throwing.

`@weasel-js/prefs/edit` exports `uniqueLeafKey`, the free key for a leaf where keys are value paths.

<!-- entry: fix api -->
