---
'@weasel-js/ui': patch
---

An editable `PropertyField` marked `unset` shows no value, as its read-only form does, rather than the fallback it was handed.

A number or text field reads empty with a `—` placeholder, a slider shows the dash, and a checkbox stays clear.

<!-- entry: fix -->
