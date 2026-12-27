---
"@weasel-js/text-dom": patch
---

Clearing a node's underline over all its text does nothing when a run is underlined too and the host cannot save runs.

The same holds for strikethrough, overline, and a script.

<!-- entry: fix -->
