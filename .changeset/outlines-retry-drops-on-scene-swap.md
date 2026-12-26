---
'@weasel-js/path-tools': major
---

Create Outlines and Outline Stroke convert nothing when the canvas's scene is replaced while a text face loads

`runCreateOutlines` can now resolve to `OutlinesDiscarded`, `{ kind: 'noop', reason: 'scene-replaced' }`, where the adapter's `getScene` answered another scene after the wait. A caller switching over its result handles that case:

```ts
const result = await runCreateOutlines(adapter);
if (result.kind === 'noop' && result.reason === 'scene-replaced') return; // nothing converted, nothing to report
```

<!-- entry: breaking fix api -->
