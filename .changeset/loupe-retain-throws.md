---
"@weasel-js/loupe": patch
---

A canvas source whose `requestRedraw` captures and then throws from `retain()` lets go of the frame it copied.

<!-- entry: fix -->
