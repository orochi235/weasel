---
"@weasel-js/audio": patch
---

`AudioGraph.replace` holds the level through its crossfade.

Replacing a unity-gain processor with another no longer dips to half level at the fade's midpoint.

<!-- entry: fix -->
