## tagTypedArrays and typedArrayReplacer write a Float16Array as a plain object of index keys, so it does not come back as a typed array
- where: packages/geom/src/typedArrayJson.ts:4 (TYPED_ARRAY_CONSTRUCTORS, read by tagTypedArray at line 50)
- scenario: `reviveTypedArrays(JSON.parse(JSON.stringify({ h: new Float16Array([1, 2]) }, typedArrayReplacer)))`. `Float16Array` is built into Node 24 (the repo's floor) and current browsers, but has no entry in the table, so `tagTypedArray` answers `undefined`, and `tagAt` falls through to `copyJSONRecord`. It is written as `{"0":1,"1":2}` and reads back as a plain object with no `length`, silently; its `NaN`/`Infinity` entries become `null`. The table claims "each typed array of numbers" and `tagTypedArrays` says "every typed array in it" is tagged. Should be tagged (`f16`) and revived as a `Float16Array`.
- evidence: read
- severity: low
- fix: packages/geom/src/typedArrayJson.ts
- size: function
- cause: constructor table missing a typed array type
- confidence: sure

## An object whose Symbol.toStringTag is 'Boolean', 'Number', 'String' or 'BigInt' is taken for a boxed primitive: it throws or loses its data
- where: packages/geom/src/typedArrayJson.ts:139 (tagAt)
- scenario: `class NumberField { v = 1; get [Symbol.toStringTag]() { return 'Number'; } }`, then `tagTypedArrays({ f: new NumberField() })` or `JSON.stringify` with `typedArrayReplacer`. `classOf` reads the user's string tag, so `tagAt` returns `Number(value)`, which is `NaN`, and the JSON is `{"f":null}`; plain `JSON.stringify` writes `{"f":{"v":1}}`. With the tag `'String'` it writes `"[object String]"`; with `'Boolean'`, `Boolean.prototype.valueOf.call(value)` throws a TypeError; with `'BigInt'` it throws "Cannot serialize a BigInt". The doc promises an object is copied "as `JSON.stringify` writes it", and instances with a string tag of their own are a supported, tested input. The boxed check should test the internal slot, not the spoofable tag.
- evidence: read
- severity: low
- fix: packages/geom/src/typedArrayJson.ts
- size: function
- cause: boxed primitives detected by Symbol.toStringTag
- confidence: sure

## typedArrayReplacer and tagTypedArrays break a JSON.rawJSON value, writing its wrapper object instead of the raw text
- where: packages/geom/src/typedArrayJson.ts:148 (tagAt, via copyJSONRecord)
- scenario: `JSON.stringify({ id: JSON.rawJSON('12345678901234567890') }, typedArrayReplacer)` on Node 24. `JSON.stringify` recognizes a raw JSON object by an internal slot, which the copy made by `copyJSONRecord` lacks, so this writes `{"id":{"rawJSON":"12345678901234567890"}}` where `JSON.stringify` alone writes `{"id":12345678901234567890}`. Before 5e6b840a79 the replacer returned such an object itself and it was written correctly. `tagAt` should return a value `JSON.isRawJSON` accepts as it is.
- evidence: read
- severity: low
- fix: packages/geom/src/typedArrayJson.ts
- size: line
- cause: copying an object drops its internal slot
- confidence: sure

## Files read

packages/geom/src/spline/catmullRom.ts
packages/geom/src/spline/interpolation.ts
packages/geom/src/spline/monotone.ts
packages/geom/src/typedArrayJson.ts
packages/geom/src/view.ts
packages/geom/src/viewToMat3.ts

<!-- done: 3 findings, files read: 6 -->
