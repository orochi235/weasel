---
'@weasel-js/prefs-schema': patch
---

A switch that sits under a section is spared by the `enableIf` that reads it, as one sitting directly in the object leaf or section that reads it is, so a disabled object or section can be turned back on.

<!-- entry: fix -->
