---
"@weasel-js/renderer": minor
"@weasel-js/svg": minor
"@weasel-js/core": minor
---

Text drawn or exported from a command built before its face loaded uses the face's own small capitals and script sizes.

`laidOutText`, now exported from `@weasel-js/core` too, brings a command's `runs` up to date; call it before reading them.

<!-- entry: fix visual api -->
