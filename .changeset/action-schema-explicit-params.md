---
"@weasel-js/routing": major
---

Actions with a declared schema must use its params in `defineAction`.

Remove the explicit params type to use the schema, or pass its exact type where you need to name it. Runtime IDs can still supply a custom params type.

<!-- entry: breaking fix -->
