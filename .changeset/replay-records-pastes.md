---
'@weasel-js/replay': minor
---

A recording keeps a paste the canvas took, with its clipboard's text and files, and its replay pastes them again

`RecordedEvent` gains a `'paste'` event (`RecordedPaste`) whose `items` are `RecordedClipboardItem`s; a pasted file is held as its `Blob` and saved into the file as base64. A paste into a text field or a modal, or one no binding took, is left out. Versions before this one refuse a file holding a paste. Code that switches over `RecordedEvent['type']` has one more case:

```ts
if (event.type === 'paste') {
  for (const item of event.items) if (item.kind === 'file') console.log(item.name, item.file.size);
}
```

<!-- entry: new api data -->
