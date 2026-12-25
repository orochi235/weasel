## Outermost selection silently drops every selected node in a parent cycle
- where: packages/select/src/tree.ts:24 (outermost)
- scenario: With selected IDs `['a', 'b']` and a parent lookup mapping `a` to `b` and `b` to `a`, each lookup finds a selected parent before the cycle guard can run. The result is an empty selection. The package changelog documents a RangeError for a cyclic parent lookup.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selected-parent shortcut masks cycles among selected IDs
- confidence: sure

## Files read

packages/select/src/index.ts  
packages/select/src/pbt.fixture.ts  
packages/select/src/same.ts  
packages/select/src/select.ts  
packages/select/src/store.ts  
packages/select/src/tree.ts

<!-- done: 1 findings, files read: 6 -->
