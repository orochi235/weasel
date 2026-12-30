---
'@weasel-js/prefs': minor
---

A layer of a prefs store can lock settings against the others.

Open it with `canLock`, then `store.lock(paths, { layer })`. What other layers hold stays stored, and `store.blocked(path)` says why a write would be refused. It is a rule the store keeps, not security.

<!-- entry: rank=60 new api -->
