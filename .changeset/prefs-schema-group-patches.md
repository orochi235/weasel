---
"@weasel-js/prefs": major
---

Preference group patches merge object fields, replace union and map values, and apply scoped values after selectors.

Use the schema group as the type argument to `PrefGroupPatch`. Pass complete replacement values for unions, including their discriminator. `PrefLeafPatch` and `PrefPatchFields` name the parts of its type.

<!-- entry: breaking api -->
