---
'@weasel-js/theme': major
---

A step, offset or contrast semantic rule refuses a `type` other than `color`, since each lands on a ramp step, which is a color.

This is breaking: `StepRule`, `OffsetRule` and `ContrastRule` narrow `type` to `'color'`, and `derive` reports such a rule with another type as `invalid` and makes no token where it used to emit a color and drop the type. Remove the `type`, or move the rule to a `ref` if the alias needs another type.

<!-- entry: breaking fix -->
