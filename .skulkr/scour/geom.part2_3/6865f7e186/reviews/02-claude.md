## A Float16Array is not tagged, and reads back as a plain object of numbered keys
- where: packages/geom/src/typedArrayJson.ts:4 (TYPED_ARRAY_CONSTRUCTORS, read by tagTypedArray)
- scenario: `reviveTypedArrays(JSON.parse(JSON.stringify(tagTypedArrays({ h: new Float16Array([1, 2]) }))))` on Node 24 or a current browser, all of which have `Float16Array` → `TAGS` has no entry for it, so `tagAt` copies it as a record and it reads back as `{ h: { 0: 1, 1: 2 } }`, with no error. The table is documented as "the constructor of each typed array of numbers" and `tagTypedArrays` as tagging "every typed array in it", so it should come back a `Float16Array`. `typedArrayReplacer` does the same, and core's snapshot codec is built on it.
- evidence: read
- severity: low
- size: function
- cause: constructor table stops at the pre-ES2025 typed arrays
- confidence: likely

## An object whose own string tag is 'String', 'Number' or 'Boolean' is unboxed as a primitive, losing its fields or throwing
- where: packages/geom/src/typedArrayJson.ts:139 (tagAt)
- scenario: a class instance with `get [Symbol.toStringTag]() { return 'Number'; }` and a field `value = 5`, held in the value passed to `tagTypedArrays` or written through `typedArrayReplacer` → `classOf` answers `'Number'`, so it is written as `Number(instance)`, `NaN`, which JSON writes as `null`. With the tag `'String'` it is written as `"[object String]"`, and with `'Boolean'`, `Boolean.prototype.valueOf.call` throws a TypeError. `JSON.stringify` unboxes only real wrapper objects and writes `{"value":5}`, and the doc promises an object is copied "as `JSON.stringify` writes it". Instances with a string tag of their own are supported input: `typedArrayJson.classes.test.ts` covers one tagged `'TaggedRaw'`.
- evidence: read
- severity: low
- size: function
- cause: boxed primitives recognized by the spoofable toStringTag, not by their internal slot
- confidence: sure

## Files read
packages/geom/src/spline/catmullRom.ts
packages/geom/src/spline/interpolation.ts
packages/geom/src/spline/monotone.ts
packages/geom/src/typedArrayJson.ts
packages/geom/src/view.ts
packages/geom/src/viewToMat3.ts

<!-- done: 2 findings, files read: 6 -->
