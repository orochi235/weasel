## axesOf rejects a plain object with an own numeric `__proto__` field, though every other path handles one
- where: packages/animator/src/engine/axes.ts:97 (axesOf)
- scenario: `axesOf(JSON.parse('{"__proto__": 1, "x": 2}'))` — `Object.keys` lists the own `__proto__` key, but the shape check reads `sample[k]`, which for `'__proto__'` goes through `Object.prototype`'s accessor and answers the prototype (`typeof` is `'object'`), so the function returns null and the value is treated as unmovable. `to`, `from` (`put` → `setOwn`), `add` and `write` all read and write the field as an own property through `getOwn`/`setOwn`, so the check is the one place that answers the question differently; `put`'s `__proto__` branch can never run.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/axes.ts
- size: line
- cause: prototype-chain read in the shape check (`sample[k]` instead of `getOwn(sample, k)`)
- confidence: sure

## Files read
packages/animator/src/engine/animatorApi.ts
packages/animator/src/engine/axes.ts
packages/animator/src/engine/codec.ts
packages/animator/src/engine/codecVoice.ts
packages/animator/src/engine/completions.ts
packages/animator/src/engine/context.ts

<!-- done: 1 findings, files read: 6 -->
