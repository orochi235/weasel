---
'@weasel-js/routing': patch
---

An ongoing action whose `start`, run from `beginUiOngoing`, begins the same action again leaves one UI handle in flight, committing the one the nested call opened.

<!-- entry: fix -->
