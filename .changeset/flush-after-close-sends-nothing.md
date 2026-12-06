---
'@weasel-js/storage': patch
'@weasel-js/prefs': patch
---

A record cache or prefs store flushed after it closed sends nothing to storage and resolves false, so a write made after close stays in the session.

<!-- entry: fix -->
