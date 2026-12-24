---
"@weasel-js/editor": major
---

`isPaperKey`, `paperSetupOf`, `paperKeyOf`, and `paperOptions` take a custom key type only with the list that has it.

Without a list they answer in `PaperKey`, the keys of `PAPERS`. A type argument on its own no longer compiles, nor does a list that may be `undefined`:

```ts
paperOptions<'poster'>();          // before
paperOptions(posters);             // after, `posters` a `readonly Paper<'poster'>[]`
paperOptions(list);                // before, `list` possibly undefined
list ? paperOptions(list) : paperOptions(); // after
```

<!-- entry: fix breaking -->
