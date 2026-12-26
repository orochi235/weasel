---
'@weasel-js/path-tools': patch
'@weasel-js/text': minor
---

A path effect reads whether a text sets ink from its runs when it has any, as layout does, not from its plain `text`

`laidOutSource(pose)` answers what a text node lays out: its runs when it has any, else its `text`.

<!-- entry: fix api -->
