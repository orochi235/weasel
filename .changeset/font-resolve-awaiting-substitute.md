---
'@weasel-js/font': minor
---

A font resolution waiting on a substitute face still loading names that face in `awaiting`.

`ResolveResult.awaiting` is `{ family, weight, style }`, set only on such a miss; `resolved` still names the requested family meanwhile.

<!-- entry: api -->
