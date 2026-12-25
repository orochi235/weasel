---
'@weasel-js/core': patch
---

A scene made with `pages` gives its page run an id no initial node states, so a sequential `generateId` no longer makes `createScene` throw

<!-- entry: fix -->
