---
'@weasel-js/diagram-formats': major
---

A Mermaid flowchart subgraph whose bracketed title has text after its closing bracket, such as `subgraph S [See [draft]]`, is refused with its line instead of taking the whole declaration as its id.

Quote a title that holds brackets:

```text
subgraph S ["See [draft]"]
```

<!-- entry: breaking fix -->
