---
'@weasel-js/diagram': major
---

`registerOutline` throws on a name starting with `~turned:`, so no registration can replace the turned form of another outline.

The prefix names the mirrored outline a downward branch symbol wears. Register a custom outline under any other name:

```ts
registerOutline('my-demux', def); // was '~turned:my-demux'
```

<!-- entry: breaking fix -->
