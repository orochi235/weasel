---
'@weasel-js/theme': patch
---

A theme read by `fromDtcg` uses the document's own value in every mode it can be shown in, including modes only the base theme or the axes extension declares.

A mode declared under `com.weasel.axes` stays selectable, with its color scheme, when the document has no token group for it.

<!-- entry: fix data -->
