---
"@weasel-js/text": major
---

Clearing a run's `fontWeight` (a patch of `{ fontWeight: undefined }`) also drops a `bold` it was hiding, so the text inherits the node's weight instead of turning bold; clearing `fontSize` likewise drops a hidden `fontScale`.

`supersededKeys` now names `fontWeight` and `fontSize` by the key being present, as it already did `bold`. A caller that cleared one of them and meant to keep the other key names it in the same patch:

```ts
applyStyleToRange(runs, start, end, { fontWeight: undefined, bold: true });
```

<!-- entry: breaking fix -->
