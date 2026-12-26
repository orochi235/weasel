---
'@weasel-js/routing': minor
---

A keymap opened by a pointer press stays open for the next input instead of closing, or running its click, on the press's own release

`KeymapStack` gains an optional `openings()`, the count of levels ever opened, which the pointer channel reads to tell
that a press opened one.

<!-- entry: api fix -->
