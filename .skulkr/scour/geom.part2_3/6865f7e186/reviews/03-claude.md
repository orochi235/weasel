## `tagAt` decides "boxed primitive" from `Symbol.toStringTag`, so an ordinary object tagged `String`, `Number` or `Boolean` is destroyed or throws
- where: packages/geom/src/typedArrayJson.ts:141 (tagAt)
- scenario: a class instance or plain object whose own string tag is one of those names, e.g. `class NumberField { min = 0; get [Symbol.toStringTag]() { return 'Number'; } }` in node data. `tagTypedArrays({ f: new NumberField() })` and `JSON.stringify(…, typedArrayReplacer)` run `Number(value)` and write `null`; tag `'String'` writes `"[object String]"`; tag `'Boolean'` throws a TypeError from `Boolean.prototype.valueOf.call`; tag `'BigInt'` throws "Cannot serialize a BigInt". `JSON.stringify` tests the internal slot, so it writes `{"min":0}`, and the doc on `tagTypedArrays` promises an object is copied "as `JSON.stringify` writes it", a class with a string tag of its own included. core's `stringifySnapshot` goes through the same code, so it loses the data too.
- evidence: read
- severity: low
- fix: packages/geom/src/typedArrayJson.classes.test.ts
- size: function
- cause: forgeable string tag used where the internal slot is meant
- confidence: sure

## The replacer copies a `JSON.rawJSON` value into a plain object, so it is written as `{"rawJSON":"…"}`
- where: packages/geom/src/typedArrayJson.ts:151 (tagAt)
- scenario: `JSON.stringify({ id: JSON.rawJSON('12345678901234567890') }, typedArrayReplacer)` (Node 24 and current browsers) → `{"id":{"rawJSON":"12345678901234567890"}}`; should be `{"id":12345678901234567890}`, as `JSON.stringify` writes it. `copyJSONRecord` copies the own `rawJSON` key and drops the internal slot `JSON.stringify` looks for. Since 5e6b840a79 the replacer copies the whole tree; before it, the replacer returned the object itself and it was written correctly. `tagTypedArrays` and core's `snapshotReplacer` do the same.
- evidence: read
- severity: low
- size: line
- cause: raw JSON objects not passed through by the copy
- confidence: sure

## A `Float16Array` is not tagged and reads back as a plain object of index keys
- where: packages/geom/src/typedArrayJson.ts:4 (TYPED_ARRAY_CONSTRUCTORS, tagTypedArray)
- scenario: `reviveTypedArrays(JSON.parse(JSON.stringify(tagTypedArrays({ h: new Float16Array([1, NaN]) }))))` → `{ h: { 0: 1, 1: null } }`: the type, the length and the NaN are silently lost. `tagTypedArrays` takes `unknown` and says "every typed array in it" becomes a `TaggedTypedArray`, and the table says it holds "each typed array of numbers"; `Float16Array` is one, and is present in Node 24, the only supported Node. No tag exists for it, so nothing reports the loss.
- evidence: read
- severity: low
- size: function
- cause: constructor table missing a numeric typed array
- confidence: sure

## Files read
packages/geom/src/spline/catmullRom.ts
packages/geom/src/spline/interpolation.ts
packages/geom/src/spline/monotone.ts
packages/geom/src/typedArrayJson.ts
packages/geom/src/view.ts
packages/geom/src/viewToMat3.ts

<!-- done: 3 findings, files read: 6 -->
