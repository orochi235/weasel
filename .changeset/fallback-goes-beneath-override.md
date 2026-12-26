---
"@weasel-js/registry": major
"@weasel-js/renderer": major
"@weasel-js/paint-kinds": major
"@weasel-js/core": major
---

An engine default registered after an app's override, such as the mesh kind that importing `@weasel-js/core/mesh` registers, goes beneath the override instead of covering it.

A `push` with `fallback: true` stacks under every registrant of its rank that is not a fallback; disposing the override uncovers it, with its shader programs.

<!-- entry: fix -->
