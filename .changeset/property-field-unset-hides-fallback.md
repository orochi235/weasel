---
'@weasel-js/ui': patch
---

An editable `PropertyField` marked `unset` shows no value, as its read-only form does, rather than the fallback value it was handed: a number field and a text field read empty with a `—` placeholder, a slider shows the dash, and a checkbox stays clear.

<!-- entry: fix -->
