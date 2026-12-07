---
'@weasel-js/labkit': patch
---

The render context of an instrument without a job has no `job` property at all, so `'job' in ctx` and `Object.hasOwn(ctx, 'job')` read false.

<!-- entry: fix -->
