---
'@weasel-js/export': major
---

`registerExportFormat` refuses, in its type, a format that requires one of its own options, since `exportRegions` may call it with `{}`

A format with a required option no longer compiles. Make the option optional and give it a default where the format reads it:

```ts
type TitledOptions = ExportOptions & { title?: string };   // was `title: string`
export: (scene, regions, opts) => write(scene, regions, (opts.title ?? 'Untitled').trim()),
```

<!-- entry: breaking fix -->
