---
'@weasel-js/diagram-formats': patch
---

Reading a Mermaid block diagram warns when a group holding no blocks comes before a block beside it, since the grid lays it out after them and a written copy keeps it there.

<!-- entry: fix -->
