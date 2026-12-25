---
'@weasel-js/export': major
---

`captureExport` refuses a `read` step that answers a promise, in its type and with a `TypeError`, since an asynchronous read could finish outside the revision it checked

A custom format's `read` reads the document synchronously and answers the values the file is written from; move anything it awaits into `warm`:

```ts
captureExport(scene, regions, {
  warm: async (doc, regions, report) => { await encoder.ready; /* load what is drawn */ },
  read: (doc, regions, report) => readPages(doc, regions, report),
});
```

<!-- entry: breaking fix -->
