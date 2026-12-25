---
'@weasel-js/labkit': major
---

An `.auto` resolver reads the same values whatever order the schema declares its settings in, and can clone, spread or serialize the config it is handed.

The config is now a plain object with no prototype: `in` and `Object.keys` answer from the schema and force nothing, a nested auto value is reached even where the stored config has no group for it, and a setting absent from it reads `undefined`, `constructor` included. A resolver that spreads the config reads every auto value in it, so one that another resolver reads back now throws its cycle in either declaration order, where before it passed when declared second.

<!-- entry: breaking fix -->
