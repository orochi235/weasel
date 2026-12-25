---
"@weasel-js/core": patch
---

A pose run stopped, canceled, or restarted from inside its own `step` discards that frame, and a later run commits as a fresh one would.

<!-- entry: fix -->
