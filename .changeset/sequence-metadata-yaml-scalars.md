---
'@weasel-js/diagram-formats': major
---

A Mermaid sequence participant's `@{ … }` metadata is read as YAML, as flowchart and kanban metadata are: escapes in a quoted value are decoded, and metadata that is not `key: value` pairs fails to import, naming its line.

A file holding such metadata, like `participant A@{ database }`, needs the key written out:

```
participant A@{ database }        %% before: read as a plain participant
participant A@{ type: database }  %% after
```

<!-- entry: breaking fix -->
