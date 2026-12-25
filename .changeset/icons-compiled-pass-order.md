---
"@weasel-js/icons-plugin": patch
---

Under rollup and rolldown, `icon()` calls in a module another plugin compiles to JS, such as a single-file component, are read from its compiled output wherever that plugin is listed.

<!-- entry: fix -->
