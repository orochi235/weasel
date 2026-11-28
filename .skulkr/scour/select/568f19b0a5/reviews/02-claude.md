# Findings: area `select`

No defects found. Checked and cleared:
- `select` toggle/range/replace/alone paths, including `forceSingle` dropping, anchor handling when the anchor is absent from `order`, `between` deduplication, and `settle` returning `state` by reference.
- `intentOf` precedence (range over toggle, single mode always replace, string vs array `toggle`).
- `rangeOf` with NaN / -0 ids (`sameId` agrees with `Set`/`includes` semantics).
- `createSelectionStore` dedup, no-op sets, and the emitter's `subscribe` being safe to pass unbound (`packages/registry/src/emitter.ts` closes over its state).
- `holderOf` / `outermost` with `null`/`undefined` roots and NaN ids; only a cyclic `parentOf` hangs, which is a malformed tree rather than reachable input.

## Files read
packages/select/src/index.ts
packages/select/src/pbt.fixture.ts
packages/select/src/same.ts
packages/select/src/select.ts
packages/select/src/store.ts
packages/select/src/tree.ts

<!-- done: 0 findings, files read: 6 -->
