---
"@weasel-js/diagram": patch
---

An effect run's preview that is the very bitmap a stage put out, or one of the sources, stays open while it is shown.

The caller of `runPipeline` or `createPass` closes such a bitmap with the other previews.
`createEffectRunner` frees it with its kind's `dispose`, once, and never closes a source.

<!-- entry: fix -->
