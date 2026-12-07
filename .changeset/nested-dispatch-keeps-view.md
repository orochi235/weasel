---
'@weasel-js/routing': patch
---

An action that dispatches another input from inside its own run no longer leaves the actions after it with the inner input's view id, platform, or coordinate mapping.

<!-- entry: fix -->
