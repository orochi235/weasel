---
'@weasel-js/forge': patch
---

The API panel quotes an object type's member name that is not an identifier, printing `{ 'data-id': string }` rather than `{ data-id: string }`.

<!-- entry: fix -->
