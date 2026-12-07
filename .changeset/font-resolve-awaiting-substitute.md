---
'@weasel-js/font': minor
---

A font resolution waiting on a substitute face that is still loading names that face in `awaiting`, so a caller can wait for the face that will draw the text.

`ResolveResult.awaiting` is `{ family, weight, style }`, set only on such a miss; `resolved` still names the requested family meanwhile.

<!-- entry: api -->
