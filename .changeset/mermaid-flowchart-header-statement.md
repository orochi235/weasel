---
'@weasel-js/diagram-formats': major
---

A Mermaid flowchart header holding more than a direction, such as `flowchart TD A --> B`, is refused with its line. A comment after the direction is skipped.

Start the first statement on a line of its own, or after a `;`:

```text
flowchart TD; A --> B
```

<!-- entry: breaking fix -->
