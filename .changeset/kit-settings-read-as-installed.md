---
'@weasel-js/react': patch
---

A kit settings store reads its overrides as they were set: mutating the object passed, or a non-enumerable field on it, no longer changes `get` without telling subscribers.

<!-- entry: fix -->
