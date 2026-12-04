---
'@weasel-js/quantity': patch
---

`formatUnit`, and `formatScoped` and `formatAxes` through it, writes an infinity as `∞` or `-∞` with no unit rather than `Infinityin`, and throws a `formatUnit:` RangeError for a `places` that is not a whole number from 0 to 100 rather than writing `NaNin` or throwing `toFixed`'s bare one.

<!-- entry: rank=-5 fix -->
