---
'@weasel-js/core': minor
'@weasel-js/editing': minor
---

A selection's `initial` takes plain strings as node ids, so `selection={{ initial: ['a'] }}` needs no `asNodeId`.

This holds for `<SceneCanvas selection>` and editing's `useSelection`.

<!-- entry: api -->
