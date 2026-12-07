---
'@weasel-js/routing': patch
---

`prefsToolOptionValues` no longer keeps an entry for every owner it was ever asked about, nor a whole store snapshot per owner, so retired tools' entries can be reclaimed.

<!-- entry: fix -->
