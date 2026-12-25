---
'@weasel-js/text': major
'@weasel-js/text-dom': patch
'@weasel-js/ui-canvas': patch
---

Setting a text range's Scale clears an explicit Size there, and setting a Size clears a Scale, so either edit takes effect.

A style patch now treats `fontSize` and `fontScale` as `bold` and `fontWeight` are treated: naming one drops the
other unless the patch names both. `supersededKey(patch)`, which answered one key or `undefined`, is replaced by
`supersededKeys(patch)`, which answers every key the patch clears:

```ts
// before
const key = supersededKey(patch);
if (key !== undefined) delete style[key];
// after
for (const key of supersededKeys(patch)) delete style[key];
```

<!-- entry: fix breaking -->
