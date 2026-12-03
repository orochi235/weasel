---
'@weasel-js/audio': patch
---

`load`, `loadAll` and `decode` on a disposed engine now reject without fetching or decoding, and `register` throws, as `analyser` and `graph` already did.

<!-- entry: fix -->
