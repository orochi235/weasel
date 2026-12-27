---
'@weasel-js/diagram': patch
---

`checkPipeline` reports `bad-split` for a `split` on a stage that is not a decision, or one that compares a `many` input.

A decision whose `split` compares a `many` input draws as a diamond; give it an input that takes one wire to draw its bands.

<!-- entry: fix visual -->
