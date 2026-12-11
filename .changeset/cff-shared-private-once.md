---
'@weasel-js/font': patch
---

A CFF face whose FDArray Font DICTs share one Private DICT is checked in time proportional to its size, and one whose INDEXes lie over one another is refused, rather than the check holding the face's load.

<!-- entry: fix -->
