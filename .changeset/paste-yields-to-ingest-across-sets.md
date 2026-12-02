---
'@weasel-js/core': patch
---

Cmd+V pastes once when the canvas registers `ingest` and the host's `useStandardActions` registers `clipboard.pasteEvent`.

`clipboard.pasteEvent` stays unregistered while `ingest` is registered in its scope, whoever registered it.

<!-- entry: fix -->
