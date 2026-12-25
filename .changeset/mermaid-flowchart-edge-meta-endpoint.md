---
'@weasel-js/diagram-formats': patch
---

A Mermaid flowchart link end written with metadata and named like a link, as `e1@{ label: "Retry" } --> C` after `A e1@--> B`, imports as a node with that label instead of leaving a dangling edge.

<!-- entry: fix -->
