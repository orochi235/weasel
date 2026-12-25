---
"@weasel-js/font": patch
---

`registerAvailableFonts` and `installedFamiliesIn` leave out a family the document has loaded a web font for, rather than offering it as installed.

<!-- entry: fix behavior -->
