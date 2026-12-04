---
'@weasel-js/audio': patch
---

An audio graph's `settled()` no longer resolves while a connection's fade-in is frozen part-open by a suspended context; it waits for the fade to finish after the resume, as a closing connection already did.

<!-- entry: fix -->
