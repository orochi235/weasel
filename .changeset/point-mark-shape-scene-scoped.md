---
'@weasel-js/labkit': patch
---

Labkit registers its point mark's painter and hit shape in each mark scene alone, so another scene's point nodes keep their own while an annotation overlay is mounted.

<!-- entry: fix -->
