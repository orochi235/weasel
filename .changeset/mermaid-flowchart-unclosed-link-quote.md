---
'@weasel-js/diagram-formats': major
---

A Mermaid flowchart link label whose quote never closes, or has text before its arrow, is refused with its line.

`A -- "Review --> B` used to import a link labeled `"Review`. Close the quote, or leave the label unquoted:

```text
A -- "Review" --> B
A -- Review --> B
```

<!-- entry: breaking fix -->
