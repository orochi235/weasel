---
'@weasel-js/core': patch
---

Cmd+V pastes once when a canvas registers `ingest` and the host's `useStandardActions` registers `clipboard.pasteEvent`: the paste action stays out while `ingest` is registered, whoever registered it.

<!-- entry: fix -->
