---
'@weasel-js/diagram-formats': major
---

A Mermaid flowchart link whose text has no closing arrow on its own line is refused with that line, even when the line ends in blanks and an arrow follows on the next.

Text such as `A -- check  ` followed by `--> B` on the next line used to read as one link. Put the closing arrow on the line the text is on:

```text
A -- check --> B
```

<!-- entry: breaking fix -->
