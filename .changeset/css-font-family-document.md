---
"@weasel-js/font": minor
---

`cssFontFamily` and `cssFontFamilyLoading` take the document whose text they set.

A document draws only the faces in its own font set, so pass an iframe's when the text is in one. Left out, it is the
script's own document.

```ts
el.style.fontFamily = cssFontFamily('Inter', 400, 'normal', el.ownerDocument);
```

<!-- entry: api -->
