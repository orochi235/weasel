---
'@weasel-js/path-tools': patch
'@weasel-js/text': minor
---

A path effect refuses a text whose runs set only blank space, whatever its plain `text` holds, and accepts one whose runs set ink over an empty `text`

`laidOutSource(pose)` answers what a text node lays out: its runs when it has any, else its `text`.

<!-- entry: fix api -->
