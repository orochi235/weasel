---
"@weasel-js/font": patch
---

Enabling machine-font outlines again retries a face whose earlier read failed, and switches to the installed face the new request chose, while earlier requests keep their hold.

<!-- entry: fix -->
