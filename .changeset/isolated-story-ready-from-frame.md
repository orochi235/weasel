---
'@weasel-js/forge': patch
---

An isolated story counts as ready only once its frame reports its schema, even when its file was already loaded for an inline story beside it, so Info no longer shows it as a story with no args before then.

<!-- entry: fix -->
