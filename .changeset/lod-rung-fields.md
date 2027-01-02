---
"@weasel-js/core": major
---

Node shape registration rejects level-of-detail fields the rung cannot use.

Remove custom paint and bounds from built-in rungs. Use a custom rung name for custom paint. Declare `children: 'skip'` to keep selected children on a custom or full rung, or use a box rung. A none rung cannot retain children.

`RungFields` and `RungKeeps` name what every rung declares and the type of `keeps`.

<!-- entry: rank=0 breaking fix -->
