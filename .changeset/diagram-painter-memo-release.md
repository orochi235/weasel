---
'@weasel-js/diagram': patch
---

Disposing `registerDiagramShape` or `registerMarkShape` frees the painter it registered once no other registration with the same options holds it, so painters registered under ever-new ids no longer pile up.

<!-- entry: fix perf -->
