---
'@weasel-js/diagram-elk': patch
---

An ELK layout routes an edge at a port with `sites` from the place facing where the edge goes, the one the diagram then draws it from.

A graph with such a port runs ELK twice: once with those ends free, to see which way each route goes, and again with each fixed at its place.

<!-- entry: fix visual -->
