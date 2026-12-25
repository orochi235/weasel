---
'@weasel-js/diagram-formats': patch
---

A Mermaid flowchart directive on a keyword's line, as in `flowchart LR %%{init: {}}%%`, is counted as a directive. It is left out of the statement, so that header reads as `LR`.

<!-- entry: fix -->
