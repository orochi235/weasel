---
'@weasel-js/quantity': minor
'@weasel-js/ui': patch
---

`retag` types its result with a literal value widened to `number`, so `retag(1 as const, 2)` is no longer typed `1`.

The new `Retagged<Q>` names that result: `Q` itself where its value is any number. Code generic over a quantity type that expected `retag` to return `Q` takes `Retagged<Q>` instead, as `QuantityView.with` and `BandEditor`'s callbacks now do.

<!-- entry: fix api -->
