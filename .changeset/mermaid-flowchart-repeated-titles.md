---
'@weasel-js/diagram-formats': patch
---

Mermaid flowchart subgraphs declared by the same title holding a space, such as two nested `subgraph "In review"`, import as separate containers, and a subgraph id declared twice is joined under the first with a warning.

<!-- entry: fix -->
