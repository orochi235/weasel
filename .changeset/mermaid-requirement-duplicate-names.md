---
'@weasel-js/diagram-formats': patch
---

Mermaid requirement export numbers only the later boxes sharing a name, with a warning, and never takes another box's name. A one-word name stays one word (`Safety_2`), so its style survives.

<!-- entry: fix data -->
