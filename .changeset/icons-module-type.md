---
"@weasel-js/icons-plugin": major
---

Under rolldown and vite, a module is read as the module type the build gives it: a `.js` module typed `ts` has its `icon()` calls rewritten, and a module typed `text`, `json` or the like is skipped.

<!-- entry: fix -->
