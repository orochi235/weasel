---
'@weasel-js/diagram-formats': major
---

A Mermaid flowchart subgraph with text after its bracketed title, such as `subgraph S [See [draft]]`, is refused with its line.

Quote a title that holds brackets:

```text
subgraph S ["See [draft]"]
```

<!-- entry: breaking fix -->
