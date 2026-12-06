---
'@weasel-js/ui': patch
---

`PrefsBar` and `MenuBar` conditions read a setting held as `null` at the default its control shows, so a control depending on it is enabled as shown.

<!-- entry: fix -->
