---
'@weasel-js/forge': patch
---

A callback inside a list arg follows its row through every panel edit, whatever moves, matches, or is added beside it, and an object an arg holds in two places reaches the story as one.

A row that keeps something in the frame now carries a `$unsent` key in JSON controls and links, naming the row it came from. A list row without one is new, so a link or a saved trial from an earlier version that edited such a list no longer gives its rows their callbacks back; reset the arg to restore them.

<!-- entry: fix data -->
