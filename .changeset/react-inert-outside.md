---
'@weasel-js/react': minor
---

`inertOutside` makes everything outside a list of kept elements inert, keeping each kept element whole and marking content that mounts later

`inertOutside(keep, root?)` returns its undo. A kept element inside another is kept with it, an overlay (`data-weasel-overlay`) after a kept branch stays live, and holds stack through `claimAttribute`, so what another modal also holds inert stays so until the last lets go. `root` defaults to the body.

<!-- entry: api new -->
