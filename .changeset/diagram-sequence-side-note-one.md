---
"@weasel-js/diagram": major
"@weasel-js/diagram-formats": major
---

A sequence side note's type takes exactly one participant, and `sequenceSpecs` refuses one naming several instead of silently drawing it beside the leftmost.

`SeqNote` is now a union on `side`: a note with `side: 'left' | 'right'` has `over: readonly [string]`, and a note over lifelines has `over: readonly [string, ...string[]]`. The new `SeqNoteAnchor` type names those two forms. Code building notes from a plain `string[]` narrows it first:

```ts
const [first, ...rest] = ids;
const note: SeqNote = side ? { kind: 'note', id, text, side, over: [first!] } : { kind: 'note', id, text, over: [first!, ...rest] };
```

`@weasel-js/diagram-formats`' Mermaid reader throws, naming the line, on `Note left of A,B` or `Note right of A,B`.

<!-- entry: breaking fix api -->
