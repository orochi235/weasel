---
"@weasel-js/ui": patch
"@weasel-js/routing": minor
---

A vetoed slider press leaves Escape and value keys available until the pointer actually edits the value.

Pointer sessions can pass an Escape predicate to decide whether to claim the key when it arrives.

<!-- entry: fix api -->
