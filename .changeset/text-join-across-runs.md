---
"@weasel-js/text": minor
"@weasel-js/text-shaping": minor
---

Letters of a joined script keep their joined forms where a word changes color, size, or face partway through.

`TextShaper.shape` takes an optional fifth argument, `context`, the text around the stretch being shaped. A shaper of
your own that ignores it still works, with letters unjoined across a run boundary.

```ts
shaper.shape(face, 'ب', [], undefined, { after: 'ب' });   // the initial form
```

<!-- entry: fix api visual -->
