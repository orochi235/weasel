---
'@weasel-js/registry': major
---

The coverage sweeps count a value as warning only when it adds a warning the item without it does not give

A value that only takes away a warning the item gives unset (a default-color warning, say) no longer passes a `'kept'`, `'warned'` or `'read'` field: a codec that drops it in silence is reported. Fix the codec, or the field's rule, where a sweep now reports a fault.

<!-- entry: breaking fix -->
