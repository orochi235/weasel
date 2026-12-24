---
"@weasel-js/core": minor
"@weasel-js/editing": minor
---

A paste reports what it left out along with what it made, so a clean paste can clear an earlier warning.

`useClipboardOps`' `onPaste` takes the omissions as a second argument, an empty list when the paste left out nothing, and `<SceneCanvas ingestion>` takes the same callback for a paste from the system clipboard:

```tsx
const report = (_ids: NodeId[], omitted: PasteOmission[]) => setStatus(noteFor(omitted));

useClipboardOps(adapter, { getSelection, onPaste: report });
<SceneCanvas ingestion={{ clipboard: { onPaste: report } }} />
```

`onPasteOmitted` and `onOmitted` are called as before, and are the only ones to hear of a paste that made nothing.

<!-- entry: rank=0 api -->
