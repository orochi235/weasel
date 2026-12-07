---
'@weasel-js/routing': patch
---

A tuned action runs with the params `paramsOf` reports: a scope that reuses an earlier tuning's params object overrides the tuning between them, and a group a tuning sets to `null` stays replaced when the caller passes one, for the invoker, `enabled`, `active`, `preview`, and `cursor` alike.

<!-- entry: fix -->
