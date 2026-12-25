---
'@weasel-js/diagram-formats': patch
---

A Mermaid flowchart directive written on a keyword's line, as in `flowchart LR %%{init: {}}%%`, is counted as a directive and left out of the statement, so the header reads as `LR`.

<!-- entry: fix -->
