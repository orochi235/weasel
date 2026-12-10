---
'@weasel-js/forge': patch
---

On macOS, a forge dev server configured to poll for changes waits for each write to settle, so a second quick save is no longer dropped.

<!-- entry: fix -->
