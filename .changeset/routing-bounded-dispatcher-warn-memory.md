---
'@weasel-js/routing': patch
---

In development, the dispatcher's once-per-owner warnings about a dead exclusive claim or a misbound ongoing action remember only the latest few hundred ids, so owners minted per instance no longer grow memory without end.

<!-- entry: fix -->
