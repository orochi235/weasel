---
'@weasel-js/diagram-formats': patch
---

Mermaid flowchart subgraphs declared by one title holding a space, such as two `subgraph "In review"`, import as separate containers. A subgraph id declared twice is joined under the first with a warning.

<!-- entry: fix -->
