---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
---

`prefScopeValue`, a store's reads, conditions, and the store's CSS read a fallback that is itself a scope as it is, without resolving it again.

<!-- entry: fix -->
