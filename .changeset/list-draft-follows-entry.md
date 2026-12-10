---
'@weasel-js/ui': patch
---

Text being typed in a `ListEditor` entry stays with that entry when the list's owner inserts or reorders entries, and is dropped when the entry can no longer be told apart, rather than overwriting whichever entry took its place.

<!-- entry: fix -->
